// Chess Trainer: Play view logic.
// Rules/PGN/FEN: chess.js (vendored). Engine: Stockfish in a Web Worker
// (engine.js). The "why" coach: why.js explains moves, tips.js picks tip
// cards. Everything runs in the browser; no accounts, no API keys.
import { Chess } from '../vendor/chess.js';
import { getStore, update, ensure } from './store.js';
import { matchOpening } from './openings.js';
import { engine } from './engine.js';
import { explainMove, gradeMove, isFlagged, flip as flipScore, showLine, netText, GRADE_LABEL, GRADE_MARK } from './why.js';
import { mergeSettings } from './settings.js';
import { startTip, repeatTip, recordMistake, findLesson } from './tips.js';
import * as B3 from './board3d.js';
import { face, icon, NAME } from './pieces.js';
import { look, glide, dragging } from './flat.js';
import { ENGINE_FROM, HIGH, clamp, pickMove, playedLike, newRating, hisTurn, threat, chance, TAG_PATTERN } from './guided.js';
import { PATTERNS } from './patterns.js';
import { RIVALS, byId as rivalById, bookMove, liking, lineup } from './rivals.js';
import { levelOf } from './road.js';
import * as BL from './blunders.js';

// U+FE0E keeps the pawn a text glyph: some phones otherwise draw it as an emoji.
const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9 };
const DIFFICULTY = [
  { label: 'Very easy', skill: 0, movetime: 150 },
  { label: 'Easy', skill: 2, movetime: 250 },
  { label: 'Medium', skill: 5, movetime: 450 },
  { label: 'Hard', skill: 9, movetime: 700 },
  { label: 'Very hard', skill: 16, movetime: 1000 },
  { label: 'My level', mine: true },
];
const MY_LEVEL = DIFFICULTY.length - 1;
const CUE_SEARCH = { movetime: 350, multipv: 1 };
// The coach's time budget, so an explanation shows in about a second on a
// phone. The player's own position is searched while he thinks (three lines,
// for the better move); the position after his move gets one quick line.
const COACH_PRE = { movetime: 700, multipv: 3 };
const COACH_POST = { movetime: 600, multipv: 1 };
const HINT_SEARCH = { movetime: 700, multipv: 3 };
const EVAL_SEARCH = { movetime: 220, multipv: 1 };
const NUDGE_LOSS = 200; // centipawns lost before the coach offers a takeback
const PRACTICE = {
  kq: { fen: '8/8/8/4k3/8/8/4K3/3Q4 w - - 0 1', label: 'K+Q vs K' },
  kr: { fen: '8/8/8/4k3/8/8/4K3/3R4 w - - 0 1', label: 'K+R vs K' },
  '2r': { fen: '8/8/8/4k3/8/8/7R/R3K3 w - - 0 1', label: 'Two rooks vs K' },
  kp: { fen: '4k3/8/4K3/4P3/8/8/8/8 w - - 0 1', label: 'K+P (king in front)' },
};
const START_FEN = new Chess().fen();

if (!getStore().blunders) update((s) => { s.blunders = BL.fromSaved(s.puzzles, Date.now()); });
ensure({ puzzles: [], guided: { rating: 900, games: 0, last: [] } });
const toCp = (s) => (!s ? 0 : s.mate != null ? (s.mate > 0 ? 100000 - s.mate : -100000 - s.mate) : s.cp);

function hasWorker() { return engine.supported; }
const game = new Chess();
const isOver = () => game.isGameOver() || !!gameEnd;
const guided = () => mode === 'computer' && !!DIFFICULTY[diffIndex].mine && !practiceMode;
const myRating = () => getStore().guided.rating;
let orientation = 'white';
let mode = 'computer';
let playerColor = 'w';
let diffIndex = MY_LEVEL;
let selected = null;
let legal = [];
let thinking = false;
let analyzing = false;
let coaching = false;
let dropped = null; // the square he just dropped a piece on, so it does not slide again
let engineReqId = 0;
let evalReqId = 0;
let reviewMarks = {};
let reviewItems = [];
let coachMode = hasWorker();
let gameEnd = null; // 'time' or 'resign' when the game stopped before the board says so
let clockMin = 0; // minutes on your clock, 0 = no clock
let clockLeft = 0; // tenths of a second
let myMoves = []; // guided: what the coach thought of each of your moves
let tookBack = 0;
let report = null; // guided: what this game says, once it is over
let rival = null; // the player he picked to beat
let style = null; // how the opponent plays this game: the rival, or someone he has to recognize
let quiz = null; // 'who is this?': { r, names, pick }
let cue = null; // what he threatens, and whether you have a strong move
let cctOn = false;
let practiceMode = false;
let practiceLabel = '';
let gameId = newGameId();
let whyState = null; // what the coach panel shows
let preview = null; // "Show me": a line played out on the board
let boardArrows = []; // [{ uci, kind: 'hint' | 'good' | 'bad' | 'next' }]
let tipState = null; // the one tip card
const shownRepeats = new Set(); // repeat-mistake cards already shown this game
let whyFolded = readFolded();

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const hasEngine = engine.supported;
// The new look (default) or the old one (?ui=old); index.html sets the class.
const UI_NEW = document.documentElement.classList.contains('ui-new');

const boardEl = document.getElementById('board');
const boardAreaEl = document.querySelector('.board-area');
const arrowsEl = document.getElementById('arrows');
const evalFillEl = document.getElementById('eval-fill');
const evalLineEl = document.getElementById('eval-line');
const statusEl = document.getElementById('status');
const openingEl = document.getElementById('opening');
const cctEl = document.getElementById('cct');
const whyEl = document.getElementById('why');
const cueEl = document.getElementById('cue');
const rivalEl = document.getElementById('rival');
const clockEl = document.getElementById('clock');
const selClock = document.getElementById('sel-clock');
const fieldRating = document.getElementById('field-rating');
const ratingEl = document.getElementById('my-rating');
const tipEl = document.getElementById('tipcard');
const thinkingEl = document.getElementById('thinking');
const thinkingTextEl = document.getElementById('thinking-text');
const copySheetEl = document.getElementById('copy-sheet');
const movesEl = document.getElementById('moves');
const movesEmptyEl = document.getElementById('moves-empty');
const materialEl = document.getElementById('material');
const reviewEl = document.getElementById('review');
const promotionEl = document.getElementById('promotion');
const gameoverEl = document.getElementById('gameover');
const copyHintEl = document.getElementById('copyhint');
const selMode = document.getElementById('sel-mode');
const selSide = document.getElementById('sel-side');
const selDiff = document.getElementById('sel-diff');
const selPractice = document.getElementById('sel-practice');
const chkCoach = document.getElementById('chk-coach');
const chkCct = document.getElementById('chk-cct');
const fieldSide = document.getElementById('field-side');
const fieldDiff = document.getElementById('field-diff');

const engineColor = () => (playerColor === 'w' ? 'b' : 'w');
const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// ---------- helpers ----------
function newGameId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}
function readFolded() {
  try { return localStorage.getItem('chessTrainer.whyFolded') === '1'; } catch (_) { return false; }
}
function saveFolded() {
  try { localStorage.setItem('chessTrainer.whyFolded', whyFolded ? '1' : '0'); } catch (_) {}
}
const uciOf = (m) => m.from + m.to + (m.promotion || '');
function sanOf(fen, uci) {
  try { return new Chess(fen).move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }).san; } catch (_) { return uci; }
}
function squareColor(square) {
  return (FILES.indexOf(square[0]) + Number(square[1])) % 2 === 0 ? 'light' : 'dark';
}
// The position on the board: the game, or a "Show me" line.
const shown = () => (preview ? preview.chess : game);
function positionMap(g) {
  const map = {};
  for (const row of g.board()) for (const cell of row) if (cell) map[cell.square] = cell;
  return map;
}
function kingSquare(color, g = game) {
  for (const row of g.board()) for (const cell of row) if (cell && cell.type === 'k' && cell.color === color) return cell.square;
  return null;
}
function lastMoveSquares() {
  if (preview) return preview.last;
  const h = game.history({ verbose: true });
  if (!h.length) return null;
  const m = h[h.length - 1];
  return { from: m.from, to: m.to };
}
function displayFilesRanks() {
  const files = orientation === 'white' ? FILES : [...FILES].reverse();
  const ranks = orientation === 'white' ? [8, 7, 6, 5, 4, 3, 2, 1] : [1, 2, 3, 4, 5, 6, 7, 8];
  return { files, ranks };
}
function squareCenter(square) {
  const { files, ranks } = displayFilesRanks();
  return { x: files.indexOf(square[0]) + 0.5, y: ranks.indexOf(Number(square[1])) + 0.5 };
}
function startingFen() {
  const h = game.getHeaders();
  return (h && h.FEN) || START_FEN;
}

// ---------- engine lines, shared by the eval bar, the coach and the hint ----------
// Keyed by position (without the move counters). A pending search is shared,
// so the coach and the eval bar never search the same position twice.
const cache = new Map();
const pending = new Map();
const posKey = (fen) => fen.split(' ').slice(0, 4).join(' ');
function analyzeCached(fen, opts) {
  const key = posKey(fen);
  const enough = (e) => e && e.multipv >= opts.multipv && e.movetime >= opts.movetime;
  const hit = cache.get(key);
  if (enough(hit)) return Promise.resolve(hit.r);
  const wait = pending.get(key);
  if (enough(wait)) return wait.promise;
  const promise = engine.analyze(fen, opts).then((r) => {
    cache.set(key, { r, multipv: opts.multipv, movetime: opts.movetime });
    if (cache.size > 80) cache.delete(cache.keys().next().value);
    return r;
  });
  const entry = { promise, multipv: opts.multipv, movetime: opts.movetime };
  pending.set(key, entry);
  const clear = () => { if (pending.get(key) === entry) pending.delete(key); };
  promise.then(clear, clear);
  return promise;
}
// With Coach mode on, the player's own positions get the coach's search (it
// also feeds the eval bar), and the position after his move the quick one.
function searchFor(fen) {
  if (coachMode && mode === 'computer' && hasEngine) return fen.split(' ')[1] === playerColor ? COACH_PRE : COACH_POST;
  return EVAL_SEARCH;
}

// ---------- rendering ----------
function render() {
  const g = shown();
  const pos = positionMap(g);
  const last = lastMoveSquares();
  const { files, ranks } = displayFilesRanks();
  const checkSq = g.inCheck() ? kingSquare(g.turn(), g) : null;
  const targets = new Map();
  if (!preview) for (const m of legal) targets.set(m.to, m.isCapture() || m.isEnPassant() ? 'capture' : 'target');

  let html = '';
  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      const square = files[f] + ranks[r];
      const cls = ['sq', squareColor(square)];
      if (square === selected) cls.push('sel');
      if (last && (square === last.from || square === last.to)) cls.push('last');
      if (square === checkSq) cls.push('check');
      const t = targets.get(square);
      if (t) cls.push(t);
      const piece = pos[square];
      const glyph = piece ? face(piece.type, piece.color) : '';
      let coords = '';
      if (f === 0) coords += `<span class="coord rank">${ranks[r]}</span>`;
      if (r === 7) coords += `<span class="coord file">${files[f]}</span>`;
      html += `<div class="${cls.join(' ')}" data-square="${square}">${glyph}${coords}</div>`;
    }
  }
  const was = look(boardEl);
  boardEl.innerHTML = html;
  boardEl.classList.toggle('previewing', !!preview);
  boardEl.classList.toggle('mated', !preview && game.isCheckmate());
  drawArrows(preview ? preview.arrows : boardArrows);

  glide(boardEl, was, dropped);
  dropped = null;

  renderStatus();
  renderOpening();
  renderMoves();
  renderMaterial();
  renderGameOver();
}

function renderStatus() {
  let text;
  if (gameEnd) text = gameEnd === 'time' ? 'Out of time.' : 'You gave up this one.';
  else if (game.isCheckmate()) text = `Checkmate! ${game.turn() === 'w' ? 'Black' : 'White'} wins.`;
  else if (game.isStalemate()) text = 'Stalemate. It is a draw.';
  else if (game.isThreefoldRepetition()) text = 'Draw by repetition';
  else if (game.isDrawByFiftyMoves()) text = 'Draw by the 50-move rule';
  else if (game.isInsufficientMaterial()) text = 'Draw: not enough pieces to mate';
  else if (game.isDraw()) text = 'Draw';
  else {
    if (mode === 'computer') text = game.turn() === playerColor ? 'Your move' : 'Computer to move';
    else text = `${game.turn() === 'w' ? 'White' : 'Black'} to move`;
    if (game.inCheck()) text = 'Check! ' + text;
  }
  statusEl.textContent = text;
  thinkingEl.classList.toggle('hidden', !thinking);
  if (thinkingTextEl) thinkingTextEl.textContent = engine.isReady() ? 'Computer is thinking…' : 'Loading the engine…';
  const showCct = cctOn && !isOver() && (mode === 'passplay' || game.turn() === playerColor);
  if (cctEl) cctEl.classList.toggle('hidden', !showCct);
}

function renderOpening() {
  if (!openingEl) return;
  if (practiceMode) { openingEl.textContent = 'Practice: ' + practiceLabel; return; }
  const name = matchOpening(game.history());
  openingEl.textContent = name ? 'Opening: ' + name : '';
}

function renderMoves() {
  const h = game.history({ verbose: true });
  if (!h.length) {
    movesEl.innerHTML = '';
    movesEmptyEl.style.display = '';
    return;
  }
  movesEmptyEl.style.display = 'none';
  const mark = (ply) => {
    const q = reviewMarks[ply];
    if (!q) return '';
    const cls = q === '??' ? 'blunder' : q === '?' ? 'mistake' : 'inacc';
    return `<span class="mk ${cls}">${q}</span>`;
  };
  // A Black first move (from a set-up position) starts the list on the right.
  const offset = h[0].color === 'b' ? 1 : 0;
  const firstNo = Number((startingFen().split(' ')[5]) || 1);
  let rows = '';
  for (let i = -offset; i < h.length; i += 2) {
    const n = firstNo + (i + offset) / 2;
    const w = i >= 0 && h[i] ? h[i].san + mark(i) : '';
    const b = h[i + 1] ? h[i + 1].san + mark(i + 1) : '';
    const wCur = i === h.length - 1 ? ' class="cur"' : '';
    const bCur = i + 1 === h.length - 1 ? ' class="cur"' : '';
    rows += `<tr><td class="num">${n}.</td><td${wCur}>${w}</td><td${bCur}>${b}</td></tr>`;
  }
  movesEl.innerHTML = rows;
  const wrap = movesEl.closest('.movelist-wrap');
  if (wrap) wrap.scrollTop = wrap.scrollHeight;
}

function renderMaterial() {
  // What was taken comes from the moves played, so a practice position starts at
  // none and a pawn that became a queen does not count as taken.
  const order = ['q', 'r', 'b', 'n', 'p'];
  const took = { w: [], b: [] };
  for (const m of game.history({ verbose: true })) if (m.captured) took[m.color].push(m.captured);
  for (const c of ['w', 'b']) took[c].sort((x, y) => order.indexOf(x) - order.indexOf(y));
  let wMat = 0;
  let bMat = 0;
  for (const row of game.board()) for (const cell of row) if (cell && cell.type !== 'k') { if (cell.color === 'w') wMat += VALUE[cell.type]; else bMat += VALUE[cell.type]; }
  const net = wMat - bMat;
  const glyphs = (arr, color) =>
    arr.length ? arr.map((t) => `<span class="cap">${icon(t, color)}</span>`).join('') : '<span class="cap-none">none</span>';
  const netText = net === 0 ? 'Material even' : net > 0 ? `White ahead +${net}` : `Black ahead +${-net}`;
  materialEl.innerHTML =
    `<div class="mat-row"><span class="mat-label">White took</span><span class="mat-pieces">${glyphs(took.w, 'b')}</span></div>` +
    `<div class="mat-row"><span class="mat-label">Black took</span><span class="mat-pieces">${glyphs(took.b, 'w')}</span></div>` +
    `<div class="mat-net">${netText}</div>`;
}

// The new look puts the game-over card under the board instead of over it,
// so the final position (the mate) stays in view.
const gameoverCardEl = document.getElementById('gameover-card');
const goEl = UI_NEW && gameoverCardEl ? gameoverCardEl : gameoverEl;
function renderGameOver() {
  if (isOver()) finishGuided();
  if (!isOver() || preview) {
    goEl.classList.add('hidden');
    goEl.innerHTML = '';
    return;
  }
  let title;
  if (gameEnd) title = gameEnd === 'time' ? 'Out of time. He wins.' : 'You gave up this one.';
  else if (game.isCheckmate()) title = `Checkmate! ${game.turn() === 'w' ? 'Black' : 'White'} wins.`;
  else if (game.isStalemate()) title = 'Stalemate. It is a draw.';
  else title = 'Game over. It is a draw.';
  goEl.innerHTML = `
    <div class="go-card">
      <div class="go-title">${title}</div>
      ${reportHtml()}
      <button id="go-analyze">Review my game</button>
      <button id="go-review" class="primary">Copy for Claude</button>
      <button id="go-new">New game</button>
    </div>`;
  goEl.classList.remove('hidden');
  goEl.querySelector('[data-turn]')?.addEventListener('click', (e) => { const t = report.turn; showMe({ fen: t.fen, played: t.exp.lines.played, better: t.exp.lines.better, which: 'played', back: e.target }); });
  goEl.querySelector('[data-next-rival]')?.addEventListener('click', (e) => window.playRival(e.target.dataset.nextRival));
  goEl.querySelector('[data-fix]')?.addEventListener('click', () => window.openFix?.(gameId));
  goEl.querySelector('[data-drill]')?.addEventListener('click', (e) => window.openDrill?.(e.target.dataset.drill));
  document.getElementById('go-analyze').addEventListener('click', () => { goEl.classList.add('hidden'); analyzeGame(); });
  document.getElementById('go-review').addEventListener('click', copyForReview);
  document.getElementById('go-new').addEventListener('click', newGame);
}

// ---------- guided games: the report at the end ----------
// Runs once for each game: the rough rating of this game, the turning point, what to drill, and your new rating.
function finishGuided() {
  if (!guided() || report || (!rival && myMoves.length < 5)) return;
  // His own last move is still with the coach: wait for its grade.
  if (!gameEnd && coachMode && game.turn() !== playerColor && myMoves[myMoves.length - 1]?.ply !== game.history().length - 1) return;
  const won = game.isCheckmate() && game.turn() !== playerColor, result = gameEnd ? 0 : game.isCheckmate() ? (won ? 1 : 0) : 0.5, was = myRating(), like = playedLike(myMoves.map((m) => m.loss));
  let now = was; update((st) => { const g = st.guided; now = g.rating = newRating(was, rival ? rival.rating : was, result, { games: g.games, helped: tookBack > 1 }); g.games += 1; g.last = [...(g.last || []), { like: like?.rating || null, result, at: Date.now() }].slice(-20); });
  const clear = !!rival && result === 1 && tookBack <= 2; if (clear) update((st) => { (st.guided.beat ||= {})[rival.id] = (st.guided.beat[rival.id] || 0) + 1; });
  const bad = myMoves.filter((m) => m.loss >= 120), turn = [...bad].sort((a, b) => b.loss - a.loss)[0] || null, tags = {}; for (const m of bad) { const t = TAG_PATTERN[m.exp.tag]; if (t) tags[t] = (tags[t] || 0) + 1; }
  report = { won: result === 1, clear, took: tookBack, was, now, like, turn, good: myMoves.filter((m) => m.exp.grade === 'best' || m.exp.grade === 'good').length, n: myMoves.length, drill: Object.keys(tags).sort((a, b) => tags[b] - tags[a])[0] || null, times: Object.values(tags).sort((a, b) => b - a)[0] || 0 };
  showRating();
}
function reportHtml() {
  if (!report) return ''; const { was, now, like, turn, good, n, drill, times } = report, num = (x) => x.toLocaleString('en-US');
  let foe = ''; if (rival) { const beat = getStore().guided.beat || {}, tier = levelOf(rival).rivals, left = tier.filter((x) => !beat[x.id]), next = left[0] || RIVALS.find((x) => !beat[x.id]);
    foe = report.clear ? `<p><b>You beat ${rival.name}.</b> ${left.length ? `${tier.length - left.length} of ${tier.length} at this level.` : 'That is the whole level.'} ${next ? `<button class="linkish" data-next-rival="${next.id}">Next: ${next.name}</button>` : ''}</p>`
      : report.won ? `<p><b>You won, but you took back ${report.took} moves.</b> Win it with two or fewer and it counts.</p>` : `<p><b>${rival.name} is still standing.</b> ${esc(rival.beat)}</p>`; }
  else if (style) foe = `<p><b>He played like ${style.name}.</b> ${esc(style.beat)}</p>`;
  const k = toFix(); if (k) foe += `<button class="go-fix" data-fix>${k === 1 ? 'Fix the blunder from this game' : `Fix your ${k} blunders from this game`}</button>`;
  if (n < 5) return `<div class="go-report">${foe}<p class="go-new-rating">Your level here: ${num(was)} to <b>${num(now)}</b>.</p></div>`;
  return `<div class="go-report">${foe}
    <p>${like ? `You played this one like about <b>${num(like.rating)}</b>. That is an estimate from ${n} moves.` : 'Too short to say how well you played.'}</p>
    <p>${good} of your ${n} moves were good or best.${tookBack ? ` You took back ${tookBack}.` : ''}</p>
    ${turn ? `<p><b>The turning point: move ${turn.no}, ${esc(turn.exp.san)}.</b> ${esc(turn.exp.headline)} <button class="linkish" data-turn>Show me</button></p>` : '<p><b>No big mistakes.</b></p>'}
    ${drill ? `<p><b>Work on: ${PATTERNS[drill].name.toLowerCase()}.</b> ${times > 1 ? `It cost you ${times} times in this game.` : PATTERNS[drill].look} <button class="linkish" data-drill="${drill}">Drill it</button></p>` : ''}
    <p class="go-new-rating">Your level here: ${num(was)} to <b>${num(now)}</b>. ${rival ? '' : 'The next opponent plays at that level.'}</p></div>`;
}

// ---------- guided games: what to look at before you move ----------
function renderCue() {
  const show = cue && !preview && !isOver() && game.turn() === playerColor && !(whyState && whyState.nudge);
  cueEl.classList.toggle('hidden', !show); if (!show) { cueEl.innerHTML = ''; return; }
  cueEl.innerHTML = `${cue.threat ? `<div class="cue bad"><p><b>What does he want?</b> ${cue.open.threat ? esc(cue.threat.text) : 'His last move made a threat. Find it.'}</p>${cue.open.threat ? '' : '<button data-cue="threat">Tell me</button>'}</div>` : ''}
    ${cue.chance ? `<div class="cue good"><p><b>You have a strong move here.</b> ${cue.open.chance ? esc(cue.chance.text) : 'Look at checks, captures, and threats.'}</p>${cue.open.chance ? '' : '<button data-cue="chance">What kind?</button>'}</div>` : ''}`;
}
cueEl.addEventListener('click', (e) => { const k = e.target.closest('[data-cue]')?.dataset.cue; if (!k || !cue) return; cue.open[k] = true; if (k === 'threat') { boardArrows = [{ from: cue.threat.from, to: cue.threat.to, kind: 'bad' }]; render(); } renderCue(); });
async function findCue() {
  cue = null; renderCue(); if (!guided() || !coachMode || isOver() || game.turn() !== playerColor) return;
  const fen = game.fen(), id = engineReqId, his = hisTurn(fen); let mine, t = null;
  try { mine = await analyzeCached(fen, COACH_PRE); if (his && fen === game.fen()) t = await engine.analyze(his, CUE_SEARCH); } catch (_) { return; }
  if (fen !== game.fen() || id !== engineReqId) return; let a = null, b = null;
  try { a = t && threat(his, t.lines[0], mine.score); b = chance(fen, mine.lines); } catch (_) {}
  if (a || b) { cue = { threat: a, chance: b, open: {} }; renderCue(); }
}

// ---------- your clock ----------
// It runs only while you are thinking. It stops while the coach talks and while he moves.
function renderClock() { clockEl.classList.toggle('hidden', !clockMin || mode !== 'computer'); if (!clockMin) return; const t = Math.ceil(clockLeft / 10); clockEl.innerHTML = `<span>Your time</span><b>${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}</b>`; clockEl.classList.toggle('low', t <= 60); }
setInterval(() => {
  if (!clockMin || mode !== 'computer' || isOver() || thinking || analyzing || coaching || preview || (whyState && whyState.nudge) || game.turn() !== playerColor || game.history().length < 1 || document.hidden || document.getElementById('play-view').classList.contains('hidden')) return;
  clockLeft -= 1; if (clockLeft % 10 === 0 || clockLeft <= 0) renderClock(); if (clockLeft <= 0) { gameEnd = 'time'; clearSelection(); boardArrows = []; cue = null; renderCue(); render(); }
}, 100);

function showRating() { if (ratingEl) ratingEl.textContent = myRating().toLocaleString('en-US'); }
// The computer's move at your level.
async function levelMove(fen) {
  const rating = rival ? rival.rating : myRating(), who = style, like = who ? (m, c) => liking(who.like, m, c) : undefined, pause = new Promise((ok) => { setTimeout(ok, 450); });
  const r = await engine.analyze(fen, { movetime: 300, multipv: 5 }), book = who && bookMove(who, game);
  // His own opening, unless it would throw the game away.
  if (book) { const c = new Chess(fen); c.move({ from: book.slice(0, 2), to: book.slice(2, 4), promotion: 'q' }); if (c.isCheckmate()) return book; if (!c.isGameOver()) { const a = await engine.analyze(c.fen(), { movetime: 200, multipv: 1 }); if (toCp(r.score) + toCp(a.score) <= (rating < 1300 ? 170 : 90)) { await pause; return book; } } }
  // From here up Stockfish plays at the rating, and half the time he takes the move he enjoys if it is about as good.
  if (rating >= ENGINE_FROM) { const near = r.lines.filter((l) => toCp(r.lines[0].score) - toCp(l.score) <= 35); if (like && near.length > 1 && Math.random() < 0.5) return pickMove(fen, near, HIGH, () => 0.5 + Math.random() / 2, like) || r.best; return engine.bestMove(fen, { elo: rating, movetime: 400 }); }
  await pause; return pickMove(fen, r.lines, rating, Math.random, like) || r.best;
}

// ---------- who you are playing ----------
// A player he picked shows how he plays. Any other guided game has someone he has to recognize.
function pickStyle() { style = null; quiz = null; if (!guided()) return; if (rival) { style = rival; return; } const near = RIVALS.filter((x) => x.plays === engineColor()).sort((a, b) => Math.abs(a.rating - myRating()) - Math.abs(b.rating - myRating())).slice(0, 4); style = near[Math.floor(Math.random() * near.length)] || null; }
function renderRival() {
  const n = game.history().length; let html = '';
  if (guided() && rival && !isOver()) html = `<details class="foe"${n < 7 ? ' open' : ''}><summary><b>${rival.name}</b><i>${rival.rating.toLocaleString('en-US')}</i></summary><p><b>How he plays.</b> ${esc(rival.how)}</p><p><b>How to beat it.</b> ${esc(rival.beat)}</p><button class="linkish" data-leave>Play someone else</button></details>`;
  else if (guided() && quiz && !isOver()) html = quiz.pick ? `<div class="foe"><p><b>${quiz.pick === quiz.r.id ? 'Yes.' : 'No.'} He plays like ${quiz.r.name}.</b> ${esc(quiz.r.spot)}</p><p><b>How to beat it.</b> ${esc(quiz.r.beat)}</p><button data-quiz="close">Got it</button></div>` : `<div class="foe"><p><b>What kind of player is this?</b> Look at what he did with his first moves.</p><div class="foe-pick">${quiz.names.map((x) => `<button data-quiz="${x.id}">${KIND[x.like]}</button>`).join('')}</div></div>`;
  if (rivalEl.dataset.now !== html) { rivalEl.dataset.now = html; rivalEl.innerHTML = html; } rivalEl.classList.toggle('hidden', !html || !!preview);
}
const KIND = { queen: 'Early queen', grab: 'Takes everything', f7: 'Rushes f7', trade: 'Trades everything', attack: 'Gives pawns to attack', steady: 'Slow and solid', pin: 'Pins and piles up', counter: 'Hits the center from the side', storm: 'Pawns at your king' };
rivalEl.addEventListener('click', (e) => { if (e.target.closest('[data-leave]')) { rival = null; applyFreshGame(); return; } const k = e.target.closest('[data-quiz]')?.dataset.quiz; if (!k) return; if (k === 'close') quiz = { ...quiz, off: true }; else quiz.pick = k; if (quiz.off) { quiz = null; asked = true; } renderRival(); });
let asked = false;
// After his fifth move, if he really did play his opening.
function maybeAsk() { if (!guided() || rival || !style || quiz || asked || game.history().length < 9 || game.history().length > 14) return; const his = game.history({ verbose: true }).filter((m) => m.color === engineColor()).map((m) => m.from + m.to); if (his.filter((u) => style.book.includes(u)).length < 3) return; quiz = { r: style, names: lineup(style), pick: null }; }
window.playRival = (id) => {
  const r = rivalById(id); if (!r) return; if (!hasEngine) { showTab('play'); return; }
  if (myMoves.length >= 8 && !isOver() && !window.confirm(`Leave the game you are in and play ${r.name}?`)) { showTab('play'); return; }
  rival = r; mode = 'computer'; selMode.value = mode; diffIndex = MY_LEVEL; selDiff.value = String(MY_LEVEL); playerColor = r.plays === 'w' ? 'b' : 'w'; selSide.value = playerColor; coachMode = true; if (chkCoach) chkCoach.checked = true; updateSetupVisibility(); showTab('play'); window.scrollTo(0, 0); applyFreshGame();
};

// ---------- eval bar ----------
function whiteScore(score, turn) {
  if (!score) return null;
  if (score.mate != null) return { mate: turn === 'w' ? score.mate : -score.mate };
  return { cp: turn === 'w' ? score.cp : -score.cp };
}
// The fill size goes through --eval so CSS can draw the bar vertically (wide
// screens) or horizontally (phones).
function setEvalFill(pct) { evalFillEl.style.setProperty('--eval', pct + '%'); }
function setEvalBar(score, turn) {
  const w = whiteScore(score, turn);
  if (!w) { setEvalFill(50); evalLineEl.textContent = ''; return; }
  let pct;
  let label;
  if (w.mate != null) {
    pct = w.mate > 0 ? 98 : 2;
    label = `Eval: M${Math.abs(w.mate)} (${w.mate > 0 ? 'White' : 'Black'})`;
  } else {
    const cp = Math.max(-1500, Math.min(1500, w.cp));
    pct = 100 / (1 + Math.exp(-cp / 350));
    const n = w.cp / 100;
    label = `Eval: ${n > 0 ? '+' : ''}${n.toFixed(1)}`;
  }
  setEvalFill(pct);
  evalLineEl.textContent = label;
}
async function updateEval() {
  if (!hasEngine) return;
  // New request id first: it also discards any evaluation still running for an earlier position.
  const id = ++evalReqId;
  if (isOver()) {
    if (game.isCheckmate()) {
      // The side to move is mated. (A "mate in 0" score is neither side's, so say it directly.)
      const whiteWon = game.turn() === 'b';
      setEvalFill(whiteWon ? 100 : 0);
      evalLineEl.textContent = `Eval: checkmate (${whiteWon ? 'White' : 'Black'} wins)`;
    } else { setEvalFill(50); evalLineEl.textContent = 'Eval: draw'; }
    return;
  }
  const fen = game.fen();
  const turn = game.turn();
  if (!engine.isReady()) evalLineEl.textContent = 'Loading the engine…';
  let r;
  try {
    r = await analyzeCached(fen, searchFor(fen));
  } catch (_) {
    if (id === evalReqId && !engine.isReady()) evalLineEl.textContent = 'Engine did not load. Check your connection, then reload.';
    return;
  }
  if (id !== evalReqId) return;
  setEvalBar(r.score, turn);
}

// ---------- arrows ----------
function arrowSvg(from, to, kind) {
  const a = squareCenter(from);
  const b = squareCenter(to);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const ex = b.x - ux * 0.3;
  const ey = b.y - uy * 0.3;
  const hw = 0.16;
  const lx = ex - uy * hw;
  const ly = ey + ux * hw;
  const rx = ex + uy * hw;
  const ry = ey - ux * hw;
  return `<g class="arrow ${kind || 'hint'}"><line x1="${a.x}" y1="${a.y}" x2="${ex}" y2="${ey}" />` +
    `<polygon points="${b.x - ux * 0.04},${b.y - uy * 0.04} ${lx},${ly} ${rx},${ry}" /></g>`;
}
function drawArrows(list) {
  let html = '';
  for (const a of list || []) {
    const from = a.from || (a.uci && a.uci.slice(0, 2));
    const to = a.to || (a.uci && a.uci.slice(2, 4));
    if (from && to) html += arrowSvg(from, to, a.kind);
  }
  arrowsEl.innerHTML = html;
}

// ---------- the coach panel (under the board) ----------
function setWhy(state) {
  whyState = state;
  renderWhy();
}
const CHEVRON = '<svg class="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
const ICON_BACK = '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>';
const ICON_NEXT = '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>';

function lessonLink(key) {
  const found = key && findLesson(key);
  if (!found) return '';
  return `<button class="linkish" data-lesson="${esc(key)}">Lesson: ${esc(found.lesson.title)} ›</button>`;
}
function betterHtml(exp) {
  if (!exp.better || exp.grade === 'best') return '';
  const label = isFlagged(exp.grade) ? 'Better' : "Engine's choice";
  return `<p class="why-better"><span class="better-move">${label}: ${esc(exp.better.san)}.</span>${exp.better.why ? ' ' + esc(exp.better.why) : ''}</p>`;
}
// The reasons read as one short paragraph.
const whyHtml = (exp) => (exp.why && exp.why.length ? `<p>${esc(exp.why.join(' '))}</p>` : '');
function lessonHtml(exp) {
  const link = lessonLink(exp.lesson);
  if (!link) return '';
  const cat = exp.info ? `<span class="why-cat">Mistake type: ${esc(exp.info.category)}</span>` : '';
  return `<div class="why-lesson">${cat}${link}</div>`;
}
// "What else": the other good moves in that position, each with its reason.
function others(fen, played, lines) {
  if (!lines || lines.length < 2) return null; const top = toCp(lines[0].score), list = [];
  for (const l of lines.slice(1)) { if (l.pv[0] === played || top - toCp(l.score) > 60) continue; try { const e = explainMove({ fen, move: l.pv[0], pre: [l], post: { pv: l.pv.slice(1), score: flipScore(l.score) } }); list.push({ san: e.san, text: [e.headline, e.why[0]].filter(Boolean).join(' ') }); } catch (_) {} }
  return { list: list.slice(0, 2), only: top - toCp(lines[1].score) > 150 };
}
function elseHtml(st) {
  if (!st.others || st.nudge) return ''; const { list, only } = st.others;
  if (list.length) return `<div class="why-else"><b>What else works</b>${list.map((o) => `<p><span class="better-move">${esc(o.san)}.</span> ${esc(o.text)}</p>`).join('')}</div>`;
  return only ? '<div class="why-else"><b>What else works</b><p>Nothing close. There was only one good move here.</p></div>' : '';
}
const hasLines = (exp) => (exp.lines.played && exp.lines.played.length) || (exp.lines.better && exp.lines.better.length > 1);

function renderWhy() {
  renderCue();
  renderRival();
  if (preview) return renderStepper();
  const st = whyState;
  if (!st) {
    whyEl.classList.add('hidden');
    whyEl.innerHTML = '';
    return;
  }
  whyEl.classList.remove('hidden');
  if (st.kind === 'loading') {
    whyEl.innerHTML = `<div class="why-card loading"><span class="dots"><span class="dot"></span><span class="dot"></span><span class="dot"></span></span> ${esc(st.text)}</div>`;
    return;
  }
  if (st.kind === 'hint') return renderHintCard(st);
  const exp = st.exp;
  const g = exp.grade;
  const actions = [];
  if (hasLines(exp)) actions.push('<button data-act="showme">Show me</button>');
  if (st.nudge) actions.push('<button data-act="takeback" class="primary">Take it back</button>', '<button data-act="keep">Keep playing</button>');
  const note = st.tookBack ? '<p class="why-note">Move taken back. The green arrow shows the better move, or find your own.</p>' : '';
  const body = `<div class="why-body">${whyHtml(exp)}${betterHtml(exp)}${elseHtml(st)}${lessonHtml(exp)}${note}</div>`;
  const acts = actions.length ? `<div class="why-actions">${actions.join('')}</div>` : '';
  // While the computer waits for a decision, the buttons come first so they
  // stay on screen under the board, even on a small phone.
  whyEl.innerHTML = `
    <div class="why-card g-${g}${whyFolded ? ' folded' : ''}${st.nudge ? ' nudge' : ''}">
      <button class="why-head" data-act="fold" aria-expanded="${whyFolded ? 'false' : 'true'}">
        <span class="grade g-${g}">${GRADE_LABEL[g]}</span>
        <span class="why-title"><b>${esc(exp.san)}</b> ${esc(exp.headline)}</span>
        ${CHEVRON}
      </button>
      ${st.nudge ? acts + body : body + acts}
    </div>`;
}

function renderHintCard(st) {
  const exp = st.exp;
  whyEl.innerHTML = `
    <div class="why-card hint">
      <div class="why-head static">
        <span class="grade g-hint">Hint</span>
        <span class="why-title">Try <b>${esc(st.san)}</b></span>
      </div>
      ${exp ? `<div class="why-body"><p class="why-lead">${esc(exp.headline)}</p>${whyHtml(exp)}${lessonHtml(exp)}</div>` : ''}
      <div class="why-actions">
        ${exp ? '' : '<button data-act="whyhint" class="primary">Why this move?</button>'}
        <button data-act="showme">Show me</button>
        <button data-act="close">Close</button>
      </div>
    </div>`;
}

// ---------- "Show me": step through the engine's line on the board ----------
function showMe(src) {
  const me = new Chess(src.fen).turn();
  const lines = {};
  if (src.played && src.played.length) lines.played = showLine(src.fen, src.played, me);
  if (src.better && src.better.length) lines.better = showLine(src.fen, src.better, me);
  const which = src.which && lines[src.which] ? src.which : lines.played ? 'played' : 'better';
  if (!lines[which]) return;
  clearSelection();
  preview = { src, me, lines, which, step: 0, chess: null, last: null, arrows: [] };
  stepTo(0);
  if (src.back) {
    const top = boardAreaEl.getBoundingClientRect().top + window.scrollY - 8;
    window.scrollTo({ top: Math.max(0, top), behavior: reduceMotion ? 'auto' : 'smooth' });
  }
}
function stepTo(k) {
  const L = preview.lines[preview.which];
  const max = L.steps.length - 1;
  const step = Math.max(0, Math.min(max, k));
  preview.step = step;
  const st = L.steps[step];
  preview.chess = new Chess(st.fen);
  preview.last = st.move ? { from: st.move.from, to: st.move.to } : null;
  const next = L.steps[step + 1];
  const first = preview.which === 'better' ? 'good' : 'bad';
  preview.arrows = next ? [{ from: next.move.from, to: next.move.to, kind: step === 0 ? first : 'next' }] : [];
  render();
  renderWhy();
}
function endShowMe(scrollBack = true) {
  if (!preview) return;
  const back = preview.src.back;
  preview = null;
  render();
  renderWhy();
  if (scrollBack && back && back.isConnected) back.scrollIntoView({ block: 'center', behavior: reduceMotion ? 'auto' : 'smooth' });
}
function renderStepper() {
  const p = preview;
  const L = p.lines[p.which];
  const max = L.steps.length - 1;
  const st = L.steps[p.step];
  const first = L.steps[1] && L.steps[1].move;
  let text;
  if (p.step === 0) {
    if (!first) text = 'No moves to show.';
    else if (p.which === 'played') text = `You played ${first.san} here. Tap Next to see what happens.`;
    else text = p.src.hint ? `The engine's move here is ${first.san}. Tap Next to see how it plays out.` : `The better move here is ${first.san}. Tap Next to see how it plays out.`;
  } else {
    text = st.text;
    if (p.step === max) {
      const end = netText(L.net, L.mate);
      if (end) text += ' ' + end;
    }
  }
  const tabs = p.lines.played && p.lines.better
    ? `<div class="step-tabs" role="tablist">
        <button role="tab" data-line="played" class="${p.which === 'played' ? 'on' : ''}" aria-selected="${p.which === 'played'}">Your move</button>
        <button role="tab" data-line="better" class="${p.which === 'better' ? 'on' : ''}" aria-selected="${p.which === 'better'}">Better move</button>
      </div>`
    : '';
  whyEl.classList.remove('hidden');
  whyEl.innerHTML = `
    <div class="why-card stepper">
      ${tabs}
      <p class="step-text" aria-live="polite">${esc(text)}</p>
      <div class="step-ctl">
        <button data-step="-1" aria-label="Back one move" ${p.step === 0 ? 'disabled' : ''}>${ICON_BACK}</button>
        <span class="step-count">${p.step === 0 ? 'Start' : `${p.step} of ${max}`}</span>
        <button data-step="1" aria-label="Next move" ${p.step === max ? 'disabled' : ''}>${ICON_NEXT}</button>
        <button data-act="done" class="primary">Done</button>
      </div>
    </div>`;
}

// ---------- tip card ----------
function showTip(card) {
  tipState = card && !(card.kind === 'level' && guided()) ? { card, moves: 0 } : null;
  renderTip();
}
function renderTip() {
  if (!tipState) {
    tipEl.classList.add('hidden');
    tipEl.innerHTML = '';
    return;
  }
  const c = tipState.card;
  tipEl.innerHTML = `
    <div class="tip-card ${c.kind}">
      <div class="tip-top"><span class="tip-label">${esc(c.label)}</span><button class="tip-x" data-act="tipclose" aria-label="Dismiss tip">×</button></div>
      <p class="tip-text">${esc(c.text)}</p>
      ${lessonLink(c.lessonKey)}
    </div>`;
  tipEl.classList.remove('hidden');
}
// A tip card steps aside on its own after a few moves.
function tipTick() {
  if (tipState && ++tipState.moves >= 4) showTip(null);
}
function noteMistake(tag, gid, ply) {
  const n = recordMistake(tag, gid, ply);
  if (n < 2) return;
  const card = repeatTip(tag);
  if (card && !shownRepeats.has(card.category)) {
    shownRepeats.add(card.category);
    showTip(card);
  }
}

// ---------- hint ----------
async function hint() {
  if (!hasEngine) return flashHint('Engine unavailable.');
  if (thinking || analyzing || coaching || preview || isOver()) return;
  if (mode === 'computer' && game.turn() !== playerColor) return;
  if (whyState && whyState.nudge) return;
  const fen = game.fen();
  const id = ++engineReqId;
  setWhy({ kind: 'loading', text: 'Thinking of a hint…' });
  let r;
  try { r = await analyzeCached(fen, HINT_SEARCH); } catch (_) { setWhy(null); return flashHint('Engine error.'); }
  if (id !== engineReqId || fen !== game.fen()) return;
  const top = r.lines && r.lines[0];
  if (!top || !top.pv.length) { setWhy(null); return flashHint('No hint available.'); }
  boardArrows = [{ uci: top.pv[0], kind: 'hint' }];
  render();
  setWhy({ kind: 'hint', fen, lines: r.lines, uci: top.pv[0], san: sanOf(fen, top.pv[0]), exp: null });
}
function explainHint() {
  const st = whyState;
  if (!st || st.kind !== 'hint') return;
  const top = st.lines[0];
  try {
    st.exp = explainMove({ fen: st.fen, move: top.pv[0], pre: st.lines, post: { pv: top.pv.slice(1), score: flipScore(top.score) }, hint: true });
  } catch (_) {
    st.exp = { headline: 'This is the strongest move here.', why: [], lesson: null, info: null };
  }
  renderWhy();
}

// ---------- interaction ----------
function clearSelection() { selected = null; legal = []; }
function clearReview() { reviewMarks = {}; reviewItems = []; reviewEl.classList.add('hidden'); reviewEl.innerHTML = ''; }
function canSelect(square) {
  const piece = game.get(square);
  if (!piece || piece.color !== game.turn()) return false;
  if (mode === 'computer' && piece.color !== playerColor) return false;
  return true;
}
function selectSquare(square) {
  selected = square;
  legal = game.moves({ square, verbose: true });
  render();
}

function onSquareClick(square) {
  if (!promotionEl.classList.contains('hidden')) return;
  if (preview || (whyState && whyState.nudge)) return;
  if (thinking || analyzing || coaching || isOver()) return;
  if (selected) {
    const mv = legal.find((m) => m.to === square);
    if (mv) return playMove(mv);
    if (canSelect(square)) return selectSquare(square);
    clearSelection();
    render();
    return;
  }
  if (canSelect(square)) selectSquare(square);
}

// Can he lift this piece right now?
const canLift = (sq) => promotionEl.classList.contains('hidden') && !preview && !(whyState && whyState.nudge) && !thinking && !analyzing && !coaching && !isOver() && canSelect(sq);

function playMove(mv) {
  if (mv.isPromotion()) {
    askPromotion(mv.color, (p) => commitMove({ from: mv.from, to: mv.to, promotion: p }, true));
    return;
  }
  commitMove({ from: mv.from, to: mv.to }, true);
}

function commitMove(desc, human) {
  const preFen = game.fen();
  let mv;
  try {
    mv = game.move(desc);
  } catch (_) {
    clearSelection();
    render();
    return;
  }
  clearSelection();
  boardArrows = [];
  if (human) clearReview();
  render();
  updateEval();
  if (human) afterHumanMove(preFen, mv);
}

function afterHumanMove(preFen, mv) {
  tipTick();
  if (coachMode && mode === 'computer' && hasEngine) return coachMove(preFen, mv);
  if (whyState) setWhy(null); // an old hint no longer fits the board
  maybeEngineMove();
}

// Coach mode: grade the move just played and say why, then let the computer reply.
async function coachMove(preFen, mv) {
  coaching = true;
  const reqId = ++engineReqId;
  const postFen = game.fen();
  const ply = game.history().length - 1;
  const gid = gameId;
  setWhy({ kind: 'loading', text: 'Checking your move…' });
  let pre;
  let post = null;
  try {
    pre = await analyzeCached(preFen, COACH_PRE);
    if (!isOver()) post = await analyzeCached(postFen, COACH_POST);
  } catch (_) {
    if (reqId === engineReqId) { coaching = false; setWhy(null); maybeEngineMove(); }
    return;
  }
  if (reqId !== engineReqId) return; // a new game or an undo came first
  coaching = false;
  let exp = null;
  try {
    exp = explainMove({ fen: preFen, move: uciOf(mv), pre: pre.lines, post: post && post.lines[0] });
  } catch (_) {}
  if (!exp) { setWhy(null); return maybeEngineMove(); }
  if (isFlagged(exp.grade) && exp.tag) noteMistake(exp.tag, gid, ply);
  keepBlunder(exp, preFen, gid);
  const nudge = !isOver() && exp.loss >= NUDGE_LOSS && (exp.grade === 'mistake' || exp.grade === 'blunder' || (isFlagged(exp.grade) && !!exp.tag));
  myMoves = myMoves.filter((m) => m.ply < ply); myMoves.push({ ply, no: Math.floor(ply / 2) + 1, loss: exp.loss || 0, exp, fen: preFen });
  setWhy({ kind: 'coach', exp, fen: preFen, nudge, others: others(preFen, uciOf(mv), pre.lines) });
  if (isOver()) renderGameOver();
  if (nudge) {
    // Show how the computer would punish it, and wait for the player's choice.
    const reply = exp.lines.played[1];
    boardArrows = reply ? [{ uci: reply, kind: 'bad' }] : [];
    render();
    return;
  }
  maybeEngineMove();
}

// A big mistake goes to Drills, "Fix your blunders", by itself. Taking the move back does not take it off the list.
function keepBlunder(exp, fen, gid) {
  if (!BL.isBlunder(exp)) return;
  update((s) => { BL.add(s.blunders, BL.make({ exp, fen, game: gid, foe: rival ? rival.name : '', at: Date.now() })); });
}
const toFix = () => (getStore().blunders || []).filter((b) => b.g === gameId).length;

function takeBack() {
  if (!whyState || !whyState.nudge) return;
  endShowMe(false);
  engineReqId++;
  game.undo(); tookBack += 1; myMoves = myMoves.filter((m) => m.ply < game.history().length);
  clearSelection();
  const exp = whyState.exp;
  whyState = { ...whyState, nudge: false, tookBack: true };
  boardArrows = exp.better ? [{ uci: exp.better.uci, kind: 'good' }] : [];
  render();
  updateEval();
  renderWhy();
}
function keepPlaying() {
  if (!whyState || !whyState.nudge) return;
  endShowMe(false);
  whyState = { ...whyState, nudge: false };
  boardArrows = [];
  render();
  renderWhy();
  maybeEngineMove();
}

async function maybeEngineMove() {
  cue = null; renderCue();
  if (mode !== 'computer' || isOver() || game.turn() !== engineColor()) return;
  if (!hasEngine) return flashHint('The engine is not available. Switch to Pass & play.');
  thinking = true;
  const reqId = ++engineReqId;
  renderStatus();
  // On the very first move the engine may still be downloading; switch the
  // indicator from "Loading the engine…" to "Computer is thinking…" once it is up.
  if (!engine.isReady()) engine.ready().then(() => { if (reqId === engineReqId) renderStatus(); }, () => {});
  const d = DIFFICULTY[diffIndex];
  let uci;
  try {
    uci = d.mine ? await levelMove(game.fen()) : await engine.bestMove(game.fen(), { skill: d.skill, movetime: d.movetime });
  } catch (_) {
    if (reqId === engineReqId) { thinking = false; flashHint('Engine error.'); renderStatus(); }
    return;
  }
  if (reqId !== engineReqId) return;
  thinking = false;
  if (uci && uci !== '(none)') {
    const desc = { from: uci.slice(0, 2), to: uci.slice(2, 4) };
    if (uci.length > 4) desc.promotion = uci[4];
    try { game.move(desc); } catch (_) {}
  }
  boardArrows = [];
  render();
  updateEval();
  maybeAsk();
  renderRival();
  findCue();
}

function askPromotion(color, cb) {
  const pieces = ['q', 'r', 'b', 'n'];
  promotionEl.innerHTML =
    `<div class="promo-card"><div class="promo-title">Promote to</div><div class="promo-row">` +
    pieces.map((p) => `<button class="promo-btn ${color}" data-piece="${p}" aria-label="${NAME[p]}">${icon(p, color)}</button>`).join('') +
    `</div></div>`;
  promotionEl.classList.remove('hidden');
  function cleanup() {
    promotionEl.classList.add('hidden');
    promotionEl.removeEventListener('click', handler);
    promotionEl.innerHTML = '';
  }
  function handler(e) {
    if (e.target === promotionEl) { cleanup(); clearSelection(); render(); return; }
    const btn = e.target.closest('[data-piece]');
    if (!btn) return;
    cleanup();
    cb(btn.dataset.piece);
  }
  promotionEl.addEventListener('click', handler);
}

// ---------- game review ----------
// The score after a move from the mover's side, given the engine's line for
// the position it leads to (or the game result there).
function scoreAfter(fenAfter, line) {
  const c = new Chess(fenAfter);
  if (c.isCheckmate()) return { mate: 1 };
  if (c.isDraw()) return { cp: 0 };
  return line && line.score ? flipScore(line.score) : null;
}

async function analyzeGame() {
  if (!hasEngine) return flashHint('Engine unavailable.');
  if (game.history().length === 0) return flashHint('Play a game first, then review it.');
  if (analyzing) return;
  endShowMe(false);
  analyzing = true;
  clearReview();
  const verbose = game.history({ verbose: true });
  const N = verbose.length;
  // Replay from where this game began (a practice position starts from its own setup).
  const tmp = new Chess(startingFen());
  const fens = [tmp.fen()];
  for (const m of verbose) {
    tmp.move({ from: m.from, to: m.to, promotion: m.promotion });
    fens.push(tmp.fen());
  }
  const inScope = (i) => mode !== 'computer' || verbose[i].color === playerColor;
  const lines = new Array(fens.length).fill(null);
  const items = [];
  const marks = {};
  const reviewId = ++engineReqId;
  const gid = gameId;

  // The move that led to position i, explained while the engine searches the next one.
  const judge = (j) => {
    const m = verbose[j];
    const uci = uciOf(m);
    const pre = lines[j] && lines[j].pv.length ? [lines[j]] : [];
    if (inScope(j)) {
      let exp = null;
      try { exp = explainMove({ fen: fens[j], move: uci, pre, post: lines[j + 1] && lines[j + 1].pv.length ? lines[j + 1] : null }); } catch (_) {}
      if (!exp) return;
      if (GRADE_MARK[exp.grade]) marks[j] = GRADE_MARK[exp.grade];
      if (isFlagged(exp.grade)) items.push({ i: j, mover: m.color, exp, fen: fens[j], uci });
    } else if (pre.length) {
      const after = scoreAfter(fens[j + 1], lines[j + 1]);
      if (!after) return;
      const { grade } = gradeMove(pre[0].score, after, pre[0].pv[0] === uci);
      if (GRADE_MARK[grade]) marks[j] = GRADE_MARK[grade];
    }
  };

  let next = engine.analyze(fens[0], EVAL_SEARCH);
  for (let i = 0; i < fens.length; i++) {
    reviewProgress(i, N);
    let r;
    try { r = await next; } catch (_) { analyzing = false; if (UI_NEW) clearReview(); return flashHint('Review failed.'); }
    if (reviewId !== engineReqId) { analyzing = false; if (UI_NEW) clearReview(); return; }
    if (i + 1 < fens.length) {
      next = engine.analyze(fens[i + 1], EVAL_SEARCH);
      next.catch(() => {});
    }
    lines[i] = r.lines && r.lines[0] ? r.lines[0] : { pv: [], score: r.score };
    if (i > 0) judge(i - 1);
  }
  analyzing = false;
  reviewMarks = marks;
  reviewItems = items;
  renderMoves();
  renderReview();
  // Remember confirmed mistakes; a category that keeps coming back gets the tip card.
  let repeat = null;
  for (const it of items) {
    if (mode === 'computer' && it.mover === playerColor) keepBlunder(it.exp, it.fen, gid);
    if (!it.exp.tag) continue;
    const n = recordMistake(it.exp.tag, gid, it.i);
    if (n >= 2 && (!repeat || n > repeat.n)) repeat = { n, tag: it.exp.tag };
  }
  if (repeat) {
    const card = repeatTip(repeat.tag);
    if (card && !shownRepeats.has(card.category)) { shownRepeats.add(card.category); showTip(card); }
  }
  flashHint(items.length ? 'Review done. Tap a flagged move to see why.' : 'Review done.');
}

// The review's progress. The old look counts in the message line at the
// bottom of the page; the new look shows a bar where the review will appear
// and scrolls it into view, so a phone shows it working and then the result.
function reviewProgress(i, n) {
  if (!UI_NEW) return flashHint(`Reviewing… ${i}/${n}`);
  const pct = n ? Math.round((i / n) * 100) : 0;
  reviewEl.innerHTML =
    '<div class="review-head">Reviewing your game…</div>' +
    `<div class="rv-bar" role="progressbar" aria-label="Review progress" aria-valuemin="0" aria-valuemax="${n}" aria-valuenow="${i}"><span style="width:${pct}%"></span></div>` +
    `<div class="review-tip">Move ${Math.min(i + 1, n)} of ${n}</div>`;
  if (reviewEl.classList.contains('hidden')) {
    reviewEl.classList.remove('hidden');
    reviewEl.scrollIntoView({ block: 'start', behavior: reduceMotion ? 'auto' : 'smooth' });
  }
}

function renderReview() {
  const items = reviewItems;
  const counts = { blunder: 0, mistake: 0, inaccuracy: 0 };
  for (const it of items) counts[it.exp.grade]++;
  const moveNo = (i) => {
    const firstNo = Number(startingFen().split(' ')[5]) || 1;
    const blackFirst = startingFen().split(' ')[1] === 'b';
    const ply = i + (blackFirst ? 1 : 0);
    return `${firstNo + Math.floor(ply / 2)}${ply % 2 === 0 ? '.' : '...'}`;
  };
  const cls = (g) => (g === 'blunder' ? 'blunder' : g === 'mistake' ? 'mistake' : 'inacc');
  let html = `<div class="review-head">Game review${mode === 'computer' ? ': your moves' : ''}</div>`;
  const many = (n, one, more) => `${n} ${n === 1 ? one : more}`;
  html += `<div class="review-counts"><span class="rq blunder">${many(counts.blunder, 'blunder', 'blunders')}</span><span class="rq mistake">${many(counts.mistake, 'mistake', 'mistakes')}</span><span class="rq inacc">${many(counts.inaccuracy, 'inaccuracy', 'inaccuracies')}</span></div>`;
  if (!items.length) {
    html += '<div class="review-empty">No serious mistakes. Well played!</div>';
  } else {
    html += '<ul class="review-list">';
    items.forEach((it, k) => {
      const e = it.exp;
      const save = it.exp.better ? `<button class="rv-save" data-k="${k}">Save as puzzle</button>` : '';
      html += `<li class="rv-item"><details${k === 0 ? ' open' : ''}>
        <summary><span class="rq ${cls(e.grade)}">${moveNo(it.i)} ${esc(e.san)}${e.mark}</span> <span class="rv-head">${esc(e.headline)}</span></summary>
        <div class="rv-body">
          ${whyHtml(e)}
          ${betterHtml(e)}
          ${lessonHtml(e)}
          <div class="rv-actions"><button data-show="${k}">Show me</button>${save}</div>
        </div>
      </details></li>`;
    });
    html += '</ul>';
    html += '<div class="review-tip">Save any of these to your <b>Learn, Daily review</b> deck, or copy the game and ask Claude about them.</div>';
  }
  reviewEl.innerHTML = html;
  reviewEl.classList.remove('hidden');
}
reviewEl.addEventListener('click', (e) => {
  const show = e.target.closest('[data-show]');
  if (show) {
    const it = reviewItems[Number(show.dataset.show)];
    if (it) showMe({ fen: it.fen, played: it.exp.lines.played, better: it.exp.lines.better, which: 'played', back: show });
    return;
  }
  const save = e.target.closest('.rv-save');
  if (save) addGamePuzzle(reviewItems[Number(save.dataset.k)], save);
});

function addGamePuzzle(item, btn) {
  if (!item || !item.exp.better || !item.fen) return;
  const e = item.exp;
  const id = 'g' + Date.now().toString(36) + item.i;
  const side = item.mover;
  const prompt = `${side === 'w' ? 'White' : 'Black'} to move. Find the best move.`;
  const idea = `From your game: you played ${e.san}${e.mark}. ${e.headline} Stronger was ${e.better.san}.${e.better.why ? ' ' + e.better.why : ''}`;
  update((s) => {
    s.puzzles = s.puzzles || [];
    if (!s.puzzles.some((p) => p.fen === item.fen)) {
      s.puzzles.push({ id, theme: 'From your game', level: 0, side, goal: 'best', fen: item.fen, solution: e.better.uci, prompt, idea });
    }
  });
  if (btn) { btn.textContent = 'Saved ✓'; btn.disabled = true; }
  flashHint('Saved to your puzzle deck (Learn, Daily review).');
}

// ---------- controls ----------
function resetCoach() {
  preview = null;
  whyState = null;
  boardArrows = [];
  shownRepeats.clear();
  renderWhy();
}

function freshGuided() { gameEnd = null; report = null; myMoves = []; tookBack = 0; cue = null; asked = false; clockLeft = clockMin * 600; renderClock(); renderCue(); pickStyle(); renderRival(); }
async function applyFreshGame() {
  engineReqId++;
  thinking = false;
  analyzing = false;
  coaching = false;
  practiceMode = false;
  practiceLabel = '';
  freshGuided();
  if (selPractice) selPractice.value = '';
  game.reset();
  gameId = newGameId();
  clearSelection();
  clearReview();
  resetCoach();
  showTip(startTip());
  orientation = mode === 'computer' && playerColor === 'b' ? 'black' : 'white';
  flashHint('');
  if (hasEngine) { try { await engine.newGame(); } catch (_) {} }
  render();
  updateEval();
  if (mode === 'computer' && engineColor() === game.turn()) maybeEngineMove();
}

function newGame() {
  // A guided game he walks away from is a game he gave up, and it still has something to teach.
  if (guided() && myMoves.length >= 8 && !isOver() && window.confirm('Give this one up and see your report? It counts as a loss. Cancel keeps you playing.')) { engineReqId++; thinking = false; coaching = false; gameEnd = 'resign'; clearSelection(); boardArrows = []; setWhy(null); cue = null; renderCue(); render(); goEl.scrollIntoView({ block: 'center' }); return; }
  if (guided() && myMoves.length >= 8 && !isOver()) return;
  if (game.history().length > 0 && !isOver()) {
    if (!window.confirm('Start a new game? The current game will be cleared.')) return;
  }
  applyFreshGame();
}

function loadPractice(v) {
  const p = PRACTICE[v];
  if (!p) return;
  engineReqId++;
  thinking = false;
  analyzing = false;
  coaching = false;
  mode = 'computer';
  selMode.value = 'computer';
  try { game.load(p.fen); } catch (_) { return; }
  freshGuided();
  gameId = newGameId();
  practiceMode = true;
  rival = null; style = null; renderRival();
  practiceLabel = p.label;
  playerColor = game.turn();
  selSide.value = playerColor;
  orientation = playerColor === 'w' ? 'white' : 'black';
  clearSelection();
  clearReview();
  resetCoach();
  showTip(null);
  updateSetupVisibility();
  if (hasEngine) engine.newGame().catch(() => {});
  flashHint(`Practice: ${p.label}. You play ${playerColor === 'w' ? 'White' : 'Black'}. Use the technique; the computer defends.`);
  render();
  updateEval();
}

function undo() {
  if (whyState && whyState.nudge) return takeBack();
  if (thinking || analyzing || coaching || preview || game.history().length === 0 || report) return;
  engineReqId++;
  tookBack += 1; cue = null; renderCue();
  clearReview();
  if (mode === 'computer') {
    game.undo();
    if (game.history().length > 0 && game.turn() !== playerColor) game.undo();
    myMoves = myMoves.filter((m) => m.ply < game.history().length);
  } else {
    game.undo();
  }
  clearSelection();
  boardArrows = [];
  setWhy(null);
  render();
  updateEval();
}

function flip() {
  orientation = orientation === 'white' ? 'black' : 'white';
  render();
}

// ---------- export ----------
function pad(n) { return String(n).padStart(2, '0'); }
function resultString() {
  if (gameEnd) return playerColor === 'w' ? '0-1' : '1-0';
  if (game.isCheckmate()) return game.turn() === 'w' ? '0-1' : '1-0';
  if (isOver()) return '1/2-1/2';
  return '*';
}
function setPgnHeaders() {
  const d = new Date();
  const sf = DIFFICULTY[diffIndex].mine ? rival ? `${rival.name} (${rival.rating})` : `Chess Trainer (level ${myRating()})` : `Stockfish (${DIFFICULTY[diffIndex].label})`;
  const white = mode === 'computer' ? (playerColor === 'w' ? 'Player' : sf) : 'Player';
  const black = mode === 'computer' ? (playerColor === 'b' ? 'Player' : sf) : 'Player';
  game.setHeader('Event', 'Chess Trainer');
  game.setHeader('Site', 'Chess Trainer (offline)');
  game.setHeader('Date', `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())}`);
  game.setHeader('White', white);
  game.setHeader('Black', black);
  game.setHeader('Result', resultString());
}

const COPY_BLOCKED = 'The browser blocked copying, so the text is shown for you to copy.';
async function copyPgn() {
  if (game.history().length === 0) return flashHint('No moves to copy yet.');
  setPgnHeaders();
  const ok = await copyText(game.pgn());
  flashHint(ok ? 'PGN copied to clipboard.' : COPY_BLOCKED);
}
async function copyFen() {
  const ok = await copyText(game.fen());
  flashHint(ok ? 'FEN copied to clipboard.' : COPY_BLOCKED);
}
async function copyForReview() {
  if (game.history().length === 0) return flashHint('Play some moves first, then copy the game.');
  setPgnHeaders();
  const result = resultString();
  const youAre = mode === 'computer' ? (playerColor === 'w' ? 'White' : 'Black') : 'both sides';
  const lines = [
    "I'm a beginner learning chess. Please review this game I just played and coach me:",
    '- What were my best and worst moves?',
    '- Where did the game turn, and what should I have played?',
    '- 2-3 concrete things to work on next time.',
    '',
    `I played: ${youAre}`,
    `Result: ${result === '*' ? 'unfinished' : result}`,
    `Moves played: ${game.history().length}`,
    '',
    'PGN:',
    game.pgn(),
    '',
    `Final position (FEN): ${game.fen()}`,
  ];
  const ok = await copyText(lines.join('\n'));
  flashHint(ok ? 'Game copied. Paste it to Claude in chat.' : COPY_BLOCKED);
}

// Clipboard: the async Clipboard API first (it needs HTTPS, which GitHub Pages
// has), then the older execCommand route, and if both are blocked, a sheet that
// shows the text already selected so it can be copied by hand.
async function copyText(text) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (_) {}
  }
  if (legacyCopy(text)) return true;
  showCopySheet(text);
  return false;
}

function legacyCopy(text) {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.style.position = 'fixed';
  ta.style.top = '0';
  ta.style.left = '0';
  ta.style.opacity = '0';
  ta.style.fontSize = '16px'; // stops iPhone zooming in on focus
  document.body.appendChild(ta);
  let ok = false;
  try {
    ta.select();
    ta.setSelectionRange(0, text.length); // iPhone ignores select()
    ok = document.execCommand('copy');
  } catch (_) {
    ok = false;
  }
  ta.remove();
  return ok;
}

function showCopySheet(text) {
  copySheetEl.innerHTML = `<div class="copy-card">
    <div class="copy-title" id="copy-title">Copy this text</div>
    <div class="copy-sub">Copying was blocked, so here it is. Select it all, copy it, then paste it to Claude.</div>
    <textarea class="copy-text" readonly spellcheck="false" aria-label="Text to copy"></textarea>
    <div class="copy-actions"><button id="copy-select">Select all</button><button id="copy-done" class="primary">Done</button></div>
  </div>`;
  const ta = copySheetEl.querySelector('textarea');
  ta.value = text;
  copySheetEl.classList.remove('hidden');
  const selectAll = () => { ta.focus(); ta.select(); ta.setSelectionRange(0, ta.value.length); };
  copySheetEl.querySelector('#copy-select').addEventListener('click', selectAll);
  copySheetEl.querySelector('#copy-done').addEventListener('click', hideCopySheet);
  selectAll();
}
function hideCopySheet() {
  copySheetEl.classList.add('hidden');
  copySheetEl.innerHTML = '';
}
copySheetEl.addEventListener('click', (e) => { if (e.target === copySheetEl) hideCopySheet(); });

let hintTimer = null;
function flashHint(msg) {
  copyHintEl.textContent = msg;
  if (hintTimer) clearTimeout(hintTimer);
  if (msg) hintTimer = setTimeout(() => { copyHintEl.textContent = ''; }, 4500);
  if (UI_NEW) showToast(msg);
}
// New look: messages ("Game copied", "Saved to your puzzle deck", engine
// errors) show as a toast at the bottom of the screen. The message line in
// the panel is at the bottom of the page, off screen on a phone.
let toastEl = null;
let toastTimer = null;
// The live region is created empty at startup so screen readers already
// watch it when the first message is set.
function ensureToast() {
  if (!toastEl) {
    toastEl = document.createElement('div');
    toastEl.className = 'toast';
    toastEl.setAttribute('role', 'status');
    toastEl.setAttribute('aria-live', 'polite');
    document.body.appendChild(toastEl);
  }
  return toastEl;
}
if (UI_NEW) ensureToast();
function showToast(msg) {
  ensureToast();
  if (toastTimer) clearTimeout(toastTimer);
  toastEl.textContent = msg;
  toastEl.classList.toggle('show', !!msg);
  if (msg) toastTimer = setTimeout(() => {
    toastEl.classList.remove('show');
    // Clear the text after the fade so the reading cursor cannot land on it
    // and the same message set again is announced again.
    setTimeout(() => { if (!toastEl.classList.contains('show')) toastEl.textContent = ''; }, 400);
  }, 4500);
}

// ---------- setup controls ----------
function updateSetupVisibility() {
  const computer = mode === 'computer';
  fieldSide.style.display = computer ? '' : 'none';
  fieldDiff.style.display = computer ? '' : 'none';
  document.getElementById('field-clock').style.display = computer ? '' : 'none';
  fieldRating.style.display = computer && DIFFICULTY[diffIndex].mine ? '' : 'none'; showRating(); renderClock();
}

selMode.addEventListener('change', () => {
  const v = selMode.value;
  if (v === mode) return;
  if (game.history().length > 0 && !isOver() && !window.confirm('Change opponent and start a new game?')) {
    selMode.value = mode;
    return;
  }
  mode = v;
  updateSetupVisibility();
  applyFreshGame();
});
selSide.addEventListener('change', () => {
  const v = selSide.value;
  if (v === playerColor) return;
  rival = null;
  if (game.history().length > 0 && !isOver() && !window.confirm('Switch sides and start a new game?')) {
    selSide.value = playerColor;
    return;
  }
  playerColor = v;
  applyFreshGame();
});
selDiff.addEventListener('change', () => {
  diffIndex = Number(selDiff.value);
  if (!DIFFICULTY[diffIndex].mine) rival = null;
  pickStyle(); renderRival();
  updateSetupVisibility(); if (guided()) findCue(); else { cue = null; renderCue(); }
  flashHint(DIFFICULTY[diffIndex].mine ? `He plays at your level, ${myRating().toLocaleString('en-US')}.` : 'Difficulty: ' + DIFFICULTY[diffIndex].label);
});
selClock.addEventListener('change', () => { clockMin = Number(selClock.value) || 0; clockLeft = clockMin * 600; renderClock(); flashHint(clockMin ? `${clockMin} minutes. It runs only while you think.` : 'No clock.'); });
fieldRating.addEventListener('click', (e) => { const by = Number(e.target.closest('[data-by]')?.dataset.by); if (!by) return; update((st) => { st.guided.rating = clamp(st.guided.rating + by); }); showRating(); });
if (selPractice) {
  selPractice.addEventListener('change', () => {
    const v = selPractice.value;
    if (!v) { applyFreshGame(); return; }
    if (game.history().length > 0 && !isOver() && !window.confirm('Load this practice position? The current game will be cleared.')) {
      selPractice.value = practiceMode ? v : '';
      return;
    }
    loadPractice(v);
  });
}
if (chkCoach) {
  chkCoach.addEventListener('change', () => {
    coachMode = chkCoach.checked;
    if (!coachMode && whyState && whyState.nudge) keepPlaying();
    // Start the coach's look at the current position right away.
    if (coachMode) { updateEval(); findCue(); } else { cue = null; renderCue(); }
  });
}
if (chkCct) chkCct.addEventListener('change', () => { cctOn = chkCct.checked; renderStatus(); });

// New look: remember the game settings (opponent, side, difficulty, Coach
// mode, the Checks/Captures/Threats reminder) on this device, so Coach mode
// does not have to be found and ticked again each time the app opens. A
// practice position is not remembered. First visit: the same defaults.
const SETTINGS_KEY = 'chessTrainer.settings';
function saveSettings() {
  try {
    let old = null;
    try { old = JSON.parse(localStorage.getItem(SETTINGS_KEY)); } catch (_) {}
    const next = mergeSettings(old, { practice: practiceMode, hasEngine, mode, side: playerColor, coach: coachMode, diff: diffIndex, cct: cctOn, clock: clockMin, v: 4 });
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
  } catch (_) {}
}
function restoreSettings() {
  let s = null;
  try { s = JSON.parse(localStorage.getItem(SETTINGS_KEY)); } catch (_) {}
  if (!s || typeof s !== 'object') return;
  if (s.mode === 'passplay' || (s.mode === 'computer' && hasEngine)) mode = s.mode;
  if (s.side === 'w' || s.side === 'b') playerColor = s.side;
  // Settings from before guided games: start once at My level with the coach on.
  if (s.v >= 4 && Number.isInteger(s.diff) && DIFFICULTY[s.diff]) diffIndex = s.diff;
  if (s.v >= 4 && hasEngine && typeof s.coach === 'boolean') coachMode = s.coach;
  if ([0, 3, 5, 10, 15].includes(s.clock)) clockMin = s.clock;
  if (typeof s.cct === 'boolean') cctOn = s.cct;
  selMode.value = mode;
  selSide.value = playerColor;
  selDiff.value = String(diffIndex);
  selClock.value = String(clockMin); clockLeft = clockMin * 600;
  if (chkCoach) chkCoach.checked = coachMode;
  if (chkCct) chkCct.checked = cctOn;
  orientation = mode === 'computer' && playerColor === 'b' ? 'black' : 'white';
}
if (chkCoach) chkCoach.checked = coachMode;
if (UI_NEW) {
  restoreSettings();
  // Runs after each control's own handler, so it saves what was applied.
  document.querySelector('.setup').addEventListener('change', (e) => { if (e.target !== selPractice) saveSettings(); });
}

// ---------- wiring ----------
boardEl.addEventListener('click', (e) => {
  const cell = e.target.closest('[data-square]');
  if (cell) onSquareClick(cell.dataset.square);
});
dragging(boardEl, { mine: canLift, pick: (sq) => { if (selected !== sq) selectSquare(sq); }, go: (sq) => { dropped = sq; onSquareClick(sq); } });
document.getElementById('btn-new').addEventListener('click', () => { endShowMe(false); newGame(); });
document.getElementById('btn-undo').addEventListener('click', () => { if (preview) return endShowMe(false); undo(); });
document.getElementById('btn-flip').addEventListener('click', flip);
document.getElementById('btn-hint').addEventListener('click', hint);
{
  const b = document.getElementById('btn-view');
  const show = () => { b.lastElementChild.textContent = B3.is3d() ? '2D' : '3D'; const t = B3.is3d() ? 'Show the flat board' : 'Show the 3D board'; b.title = t; b.setAttribute('aria-label', t); };
  b.hidden = !B3.can3d; show(); B3.onChange(show);
  b.addEventListener('click', () => B3.set3d(!B3.is3d()));
}
document.getElementById('btn-analyze').addEventListener('click', analyzeGame);
document.getElementById('btn-review').addEventListener('click', copyForReview);
document.getElementById('btn-pgn').addEventListener('click', copyPgn);
document.getElementById('btn-fen').addEventListener('click', copyFen);

whyEl.addEventListener('click', (e) => {
  const step = e.target.closest('[data-step]');
  if (step && preview) return stepTo(preview.step + Number(step.dataset.step));
  const line = e.target.closest('[data-line]');
  if (line && preview) {
    preview.which = line.dataset.line;
    preview.step = 0;
    return stepTo(0);
  }
  const act = e.target.closest('[data-act]');
  if (!act) return;
  const a = act.dataset.act;
  if (a === 'done') return endShowMe(true);
  if (a === 'fold') {
    whyFolded = !whyFolded;
    saveFolded();
    return renderWhy();
  }
  if (a === 'takeback') return takeBack();
  if (a === 'keep') return keepPlaying();
  if (a === 'whyhint') return explainHint();
  if (a === 'close') {
    boardArrows = [];
    render();
    return setWhy(null);
  }
  if (a === 'showme' && whyState) {
    if (whyState.kind === 'hint') return showMe({ fen: whyState.fen, better: whyState.lines[0].pv, which: 'better', hint: true });
    const exp = whyState.exp;
    // A best move has no better line to compare with.
    const better = exp.grade === 'best' ? null : exp.lines.better;
    return showMe({ fen: whyState.fen, played: whyState.tookBack ? null : exp.lines.played, better, which: whyState.tookBack ? 'better' : 'played' });
  }
});
tipEl.addEventListener('click', (e) => {
  if (e.target.closest('[data-act="tipclose"]')) showTip(null);
});
// Lesson links in the coach panel, the tip card and the review open that lesson.
document.getElementById('play-view').addEventListener('click', (e) => {
  const link = e.target.closest('[data-lesson]');
  if (!link) return;
  if (preview) endShowMe(false);
  showTab('learn', link.dataset.lesson);
  window.scrollTo(0, 0);
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !copySheetEl.classList.contains('hidden')) { hideCopySheet(); return; }
  // Leave arrow keys alone while a text box or dropdown has focus.
  if (e.target && e.target.closest && e.target.closest('textarea, select, input:not([type=checkbox]):not([type=radio])')) return;
  if (preview) {
    if (e.key === 'ArrowLeft') { e.preventDefault(); stepTo(preview.step - 1); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); stepTo(preview.step + 1); }
    else if (e.key === 'Escape') endShowMe(true);
    return;
  }
  if (e.key === 'ArrowLeft') undo();
});

// ---------- status strip (new look, phones) ----------
// Repeats the status card (whose move, check, the computer thinking, the
// opening, the eval, the Checks/Captures/Threats reminder) in one line right
// above the board. It only watches the card, so no game logic changes.
const stripEl = document.getElementById('strip');
if (UI_NEW && stripEl) {
  const stripTextEl = document.getElementById('strip-text');
  const stripSubEl = document.getElementById('strip-sub');
  const stripEvalEl = document.getElementById('strip-eval');
  const stripCctEl = document.getElementById('strip-cct');
  const setText = (el, t) => { if (el.textContent !== t) el.textContent = t; };
  const renderStrip = () => {
    const busy = !thinkingEl.classList.contains('hidden');
    const over = isOver();
    let state = 'you';
    if (busy) state = 'busy';
    else if (over) state = 'over';
    else if (game.inCheck()) state = 'check';
    else if (mode === 'computer' && game.turn() !== playerColor) state = 'wait';
    stripEl.dataset.state = state;
    const text = busy ? thinkingTextEl.textContent : statusEl.textContent;
    setText(stripTextEl, text);
    // The eval line also carries engine messages ("Loading the engine…").
    const ev = evalLineEl.textContent;
    const isEval = ev.startsWith('Eval:');
    const note = !isEval && ev && ev !== text ? ev : '';
    setText(stripSubEl, note || openingEl.textContent.replace(/^Opening: /, ''));
    stripSubEl.classList.toggle('note', !!note);
    setText(stripEvalEl, isEval && !over ? ev.slice(5).trim() : '');
    stripCctEl.classList.toggle('hidden', cctEl.classList.contains('hidden'));
  };
  const watch = new MutationObserver(renderStrip);
  for (const el of [statusEl, openingEl, evalLineEl, thinkingTextEl]) watch.observe(el, { childList: true, characterData: true, subtree: true });
  for (const el of [thinkingEl, cctEl]) watch.observe(el, { attributes: true, attributeFilter: ['class'] });
  renderStrip();
}

// Lessons / Drills / Play / Study tabs. The app opens on Lessons (index.html, school.js).
const TABS = {
  lessons: [document.getElementById('tab-lessons'), document.getElementById('school-view')],
  drills: [document.getElementById('tab-drills'), document.getElementById('drill-view')],
  play: [document.getElementById('tab-play'), document.getElementById('play-view')],
  learn: [document.getElementById('tab-learn'), document.getElementById('learn-view')],
};
function showTab(which, lessonKey) {
  for (const [name, [tab, view]] of Object.entries(TABS)) {
    view.classList.toggle('hidden', name !== which);
    tab.classList.toggle('on', name === which);
    tab.setAttribute('aria-selected', String(name === which));
  }
  // The 3D board stands on whichever board is on the screen.
  if (which === 'play') B3.attach(boardEl.parentElement, { tap: (sq) => boardEl.querySelector(`[data-square="${sq}"]`)?.click() });
  else if (which === 'lessons') window.schoolBoard?.();
  else if (which === 'drills') window.drillBoard?.();
  else B3.leave();
  if (which === 'learn' && window.learnView) {
    if (lessonKey) window.learnView.openLesson(lessonKey);
    else window.learnView.refresh();
  }
}
// "Back to the game" in a lesson opened from the coach.
window.showPlay = () => {
  showTab('play');
  window.scrollTo(0, 0);
};
window.showDrills = () => showTab('drills');
window.showLessons = () => showTab('lessons');
for (const [name, [tab]] of Object.entries(TABS)) tab.addEventListener('click', () => showTab(name));

if (!hasEngine) {
  mode = 'passplay';
  selMode.value = 'passplay';
  const opt = selMode.querySelector('option[value="computer"]');
  if (opt) opt.disabled = true;
  document.getElementById('btn-hint').disabled = true;
  document.getElementById('btn-analyze').disabled = true;
  if (selPractice) selPractice.disabled = true;
  if (chkCoach) chkCoach.disabled = true;
  flashHint('No engine found, so the game is in Pass & play mode.');
}
updateSetupVisibility();
showTip(startTip());
render();
updateEval();
// A remembered "You play: Black" means the computer opens the game.
pickStyle();
clockLeft = clockMin * 600; renderClock();
if (UI_NEW && mode === 'computer' && engineColor() === game.turn()) maybeEngineMove(); else findCue();
