// One puzzle on the lesson board, used by the lessons and the drills.
// He makes his mistake, you find the answer. A wrong move shows what he does back and why.
import { load, uci, punish, NAME } from './lessons.js';
import { PATTERNS, because, mainPattern } from './patterns.js';
import { explainMove, gradeMove, flip } from './why.js';
import { engine } from './engine.js';
import { wait, legal, kingAt } from './lessonboard.js';

const mv = (chess, u) => chess.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
const late = (p, ms) => Promise.race([p, wait(ms).then(() => { throw new Error('too slow'); })]);
// A point inside a number (-0.3) does not end a sentence.
export const sentences = (t) => t.replace(/([.!?])\s+/g, '$1\n').split('\n').filter(Boolean);

// Why a move is not the answer. Never names the answer. Returns { text, reply, fine }: fine = it was about as good.
// What his reply picks up, when the longer explanation has nothing to say.
const WORTH = { p: 1, n: 3, b: 3, r: 5, q: 9 }, WORD = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen' };
function taken(c, m, reply) { if (!reply) return ''; const d = load(c.fen()), t = mv(d, reply); if (!t?.captured) return ''; const back = d.moves({ verbose: true }).some((x) => x.to === t.to); return WORTH[t.captured] - (back ? WORTH[t.piece] || 0 : 0) - (m.captured ? WORTH[m.captured] : 0) > 0 ? `He takes your ${WORD[t.captured]}${back ? ', and it is worth more than what you get back' : ''}.` : ''; }
export async function whyNot(fen, move, answer) {
  const c = load(fen), m = mv(c, move); if (c.isStalemate()) return { text: 'Stalemate. He is not in check and has no move, so it is a draw.' };
  const names = answer ? [load(fen).move({ from: answer.slice(0, 2), to: answer.slice(2, 4), promotion: answer[4] }).san.replace(/[+#]/g, '')] : [];
  if (engine.supported) {
    try {
      const pre = await late(engine.analyze(fen, { movetime: 420 }), 9000), post = c.isGameOver() ? null : await late(engine.analyze(c.fen(), { movetime: 420 }), 9000);
      const line = post?.lines[0], exp = explainMove({ fen, move, pre: pre.lines, post: line }), g = line && gradeMove(pre.score, flip(line.score), false);
      if (!answer) names.push(exp.better?.san?.replace(/[+#]/g, '') || '?');
      const text = sentences([exp.headline, ...exp.why].join(' ')).map((x) => x.trim()).filter((x) => !names.some((n) => x.includes(n)) && !/engine (prefers|likes)|Missed|misses|instead of [+-]?[\d#]/i.test(x)).slice(0, 3).join(' ');
      return { loss: g ? g.loss : null, reply: line?.pv?.[0], fine: !!g && (g.grade === 'best' || g.grade === 'good') && g.loss < 35, text: text || taken(c, m, line?.pv?.[0]) || 'It is not a terrible move, but it lets a much better one go.' };
    } catch { /* fall back to what the rules alone can tell */ }
  }
  const p = punish(load(fen), m); return p?.kind === 'mate' ? { reply: p.move, text: 'That lets him checkmate you.' } : p?.kind === 'take' ? { reply: p.move, text: `He takes your ${p.what}.` } : { text: 'It does nothing to him.' };
}

// The reason, in a card under the board. full adds what to look for next time.
export function whyCard(pz, full = false) {
  const w = because(pz), p = PATTERNS[mainPattern(pz)];
  return `<div class="sc-why"><p><b>Why it works</b>${w.first} ${w.end}</p>${full ? `<p><b>${p.name}</b>${p.why}</p><p><b>Look for</b>${p.look}</p><p><b>Watch out</b>${p.care}</p>` : ''}</div>`;
}

// His mistake and the whole answer, played by themselves.
export async function watch({ B, pz, live, note, buttons, done }) {
  const c = load(pz.fen); buttons(); note(''); B.arrow(); B.clear('last', 'check'); B.set(c); await wait(900);
  for (const [i, u] of pz.moves.entries()) { if (!live()) return; B.slide(mv(c, u)); B.clear('check'); if (c.isCheck()) B.mark('check', [kingAt(c, c.turn())]); note(i === 0 ? 'His mistake.' : i % 2 ? 'The answer.' : ''); await wait(1150); }
  if (!live()) return; if (c.isCheckmate()) B.wrap.classList.add('won'); note(''); done();
}

// help: the first hint is already on the screen. fast: no reasons and no second try (the timed drill). from: the position is already past his mistake.
// onMiss() once for every wrong move; onDone({ clean, shown }).
export function solve({ B, pz, live, note, buttons, help = false, fast = false, onMiss = () => {}, onDone }) {
  let chess = load(pz.fen), k = 1, misses = 0, hints = 0, shown = false; const p = PATTERNS[mainPattern(pz)];
  const red = () => { B.clear('check'); if (chess.isCheck()) B.mark('check', [kingAt(chess, chess.turn())]); };
  const make = (u) => { const r = mv(chess, u); B.slide(r); red(); return r; };
  const at = (n) => { chess = load(pz.fen); let r; for (const u of pz.moves.slice(0, n)) r = mv(chess, u); B.set(chess); B.clear('last', 'yes'); B.arrow(); B.mark('last', [r.from, r.to]); red(); };
  const finish = () => { B.input = null; B.select(null); B.clear('yes'); if (chess.isCheckmate()) B.wrap.classList.add('won'); onDone({ clean: !misses && !hints && !shown, shown }); };
  const idle = () => { if (fast) { buttons(); return; } buttons([hints || misses ? 'Another hint' : 'Hint', tip], ...(misses || hints > 1 ? [['Show me', reveal]] : [])); };
  function tip() { hints += 1; const u = pz.moves[k], step = hints + (help ? 1 : 0); if (step === 1) note(p.look); else if (step === 2) { note(`Look at your ${NAME[chess.get(u.slice(0, 2)).type]} on ${u.slice(0, 2)}.`); B.mark('yes', [u.slice(0, 2)]); } else { note('This one.'); B.arrow(u.slice(0, 2), u.slice(2, 4), 'good'); } idle(); }
  async function reveal() { shown = true; B.input = null; buttons(); note(''); at(k); await wait(500); for (const u of pz.moves.slice(k)) { if (!live()) return; make(u); await wait(1000); } if (live()) finish(); }
  function arm() {
    const me = chess.turn();
    B.input = { dots: true, mine: (sq) => chess.get(sq)?.color === me, moves: (sq) => legal(chess, sq), empty() { note('Tap one of your pieces first.'); }, go(a, b) {
      const all = legal(chess, a).filter((x) => x.to === b); if (!all.length) { B.shake(a); B.select(a, true); note(chess.isCheck() ? 'You are still in check.' : 'It cannot go there.', 'bad'); return; }
      if (all.length > 1) { B.input = null; B.select(null); note('Turn it into what?'); buttons(...['q', 'r', 'b', 'n'].map((t) => [NAME[t][0].toUpperCase() + NAME[t].slice(1), () => attempt(a + b + t), 'pick'])); return; } attempt(uci(all[0]));
    } }; idle();
  }
  async function attempt(u) {
    B.input = null; B.select(null); B.arrow(); B.clear('yes'); note(''); buttons(); const fen = chess.fen(), want = pz.moves[k]; make(u);
    if (u === want || chess.isCheckmate()) { k += 1; if (k >= pz.moves.length || chess.isCheckmate()) { finish(); return; } await wait(fast ? 260 : 480); if (!live()) return; make(pz.moves[k]); k += 1; await wait(fast ? 180 : 320); if (live()) arm(); return; }
    if (fast) { misses += 1; onMiss(); at(k); B.arrow(want.slice(0, 2), want.slice(2, 4), 'good'); await wait(1000); if (live()) finish(); return; }
    note('Let me see what he does about that.'); const w = await whyNot(fen, u, want); if (!live()) return;
    const again = ['Try again', () => { at(k); note(''); arm(); }, 'primary'];
    if (w.fine) { note('That one is good too. There is one even stronger. Find it.', 'good'); buttons(again); return; }
    misses += 1; onMiss(); await wait(200); if (!live()) return; if (w.reply) make(w.reply); note(w.text, 'bad'); buttons(['Show me', reveal], again);
  }
  B.set(chess); red();
  (async () => { await wait(fast ? 260 : 650); if (!live()) return; make(pz.moves[0]); await wait(fast ? 200 : 320); if (live()) arm(); })();
}
