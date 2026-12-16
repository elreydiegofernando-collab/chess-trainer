// The game screen (PLAN 3.3 T09; spec P4, P6, P8, G5): the header row with the status, the bot strip, the
// board, his strip, a notice area (engine loading, engine failed, offline, could not save) and the
// result card. The grade slot and the action row come with later tickets.
//
// It draws what the session (core/game.js) holds and tells the session what he did. The bot keeps
// thinking if he leaves the screen; the screen only subscribes while it is on the page.
import { el } from '../text.js';
import { createBoard, pieceGlyph } from '../board.js';
import { DRAW_TEXT, capturedPieces, legalTargets, statusText, PIECE_WORD } from '../../core/game.js';

const SAVE_WORDS = {
  full: ['Could not save.', 'Your phone has no room, or private browsing is on. Your last change was not kept.'],
  blocked: ['Could not save.', 'Your phone has no room, or private browsing is on. Your last change was not kept.'],
  newer: ['Could not save.', 'The saved data on this phone is from a newer version, so nothing was changed.'],
};
const SAVE_OTHER = ['Could not save.', 'Your saved data could not be updated. Your last change was not kept.'];

const motionOn = (settings, win) => {
  if (settings && settings.reduceMotion) return false;
  try {
    return !(win && win.matchMedia && win.matchMedia('(prefers-reduced-motion: reduce)').matches);
  } catch (_) {
    return true;
  }
};

// ctx = {
//   session,        the game session
//   getSettings(),  the current settings
//   getEstimate(),  his rounded estimate, or null before placement
//   back(),         leave the screen (router.back)
//   openPromotion(color, onPick)   open the promotion sheet; onPick('q' | 'r' | 'b' | 'n') after a choice
//   win             the window (for the reduced-motion setting)
// }
export function renderGame(ctx) {
  const { session } = ctx;
  let picked = null;
  let lastPly = session.view().rec ? session.view().rec.moves.length : 0;

  const board = createBoard({ onSquare: (sq) => onSquare(sq) });
  const back = el('button', { type: 'button', class: 'back' }, el('span', { 'aria-hidden': 'true' }, '‹'), ' Back');
  back.addEventListener('click', () => ctx.back());
  const status = el('h1', { class: 'game-status', tabindex: '-1', 'aria-live': 'polite' }, '');
  const unrated = el('span', { class: 'chip neu', hidden: true }, 'Unrated');
  const botStrip = el('div', { class: 'strip' });
  const meStrip = el('div', { class: 'strip' });
  const notice = el('div', { class: 'game-notice' });
  const result = el('div', { class: 'game-result' });
  const root = el(
    'div',
    { class: 'page game' },
    el('div', { class: 'game-head' }, back, status, unrated),
    el('div', { class: 'game-main' }, botStrip, el('div', { class: 'bwrap' }, board.root), meStrip),
    el('div', { class: 'game-side' }, notice, result),
  );

  function capturedRow(types, color, who) {
    if (types.length === 0) return null;
    const words = types.map((t) => PIECE_WORD[t]).join(', ');
    return el('span', { class: 'cap', role: 'img', 'aria-label': who + ' captured: ' + words }, types.map((t) => pieceGlyph(t, color)));
  }

  function strip(node, name, detail, captured) {
    // (replaceChildren would write the word "null" for a null child, so only real nodes go in)
    const kids = [el('span', { class: 'avatar', 'aria-hidden': 'true' }, name[0].toUpperCase()), el('span', { class: 'b' }, name), el('span', { class: 'quiet' }, detail)];
    if (captured) kids.push(captured);
    node.replaceChildren(...kids);
  }

  function noticeCard(title, line, buttonText, onClick, extra) {
    const kids = [el('p', { class: 'b' }, title), el('p', { class: 'quiet' }, line)];
    if (extra) kids.push(extra);
    if (buttonText) {
      const b = el('button', { type: 'button', class: 'btn main-btn' }, buttonText);
      b.addEventListener('click', onClick);
      kids.push(b);
    }
    return el('div', { class: 'card', role: 'status' }, kids);
  }

  function renderNotice(v) {
    const cards = [];
    if (v.engine === 'loading') {
      // No byte count on purpose: the engine cannot report one without a network call, which the rules forbid.
      // The animated bar with the spec's words stays until T15 (the service worker).
      const bar = el('div', { class: 'bar', role: 'progressbar', 'aria-label': 'Getting the chess engine ready' }, el('div', { class: 'bar-fill' }));
      cards.push(noticeCard('Getting the chess engine ready.', 'This takes a moment the first time. After this, the app works without internet.', null, null, bar));
    } else if (v.engine === 'offline') {
      cards.push(noticeCard('No internet', 'The first visit needs the internet, about 7 MB. Connect and try again.', 'Try again', () => session.retry()));
    } else if (v.engine === 'failed') {
      cards.push(noticeCard('The chess engine did not start.', 'Lessons still work. Games against bots need the engine.', 'Retry', () => session.retry()));
    }
    else if (v.engine === 'botFailed') {
      cards.push(noticeCard('The bot could not make its move.', 'Your game is kept. Try again.', 'Retry', () => session.retry()));
    }
    if (v.replaced) {
      cards.push(noticeCard('This game was replaced in another tab.', 'Open the newer game to carry on with it.', 'Open the newer game', () => session.takeStored()));
    }
    if (v.saveProblem) {
      const [t, l] = SAVE_WORDS[v.saveProblem] || SAVE_OTHER;
      cards.push(noticeCard(t, l, 'Try again', () => session.retry()));
    }
    notice.replaceChildren(...cards);
  }

  function renderResult(v) {
    if (!v.outcome) {
      result.replaceChildren();
      return;
    }
    const o = v.outcome;
    const note = session.ratingNote();
    const kids = [];
    if (o.kind === 'checkmate') kids.push(el('p', { class: 't-emph' }, o.winner === v.rec.side ? 'You won' : 'You lost'));
    else kids.push(el('p', { class: 't-emph' }, DRAW_TEXT[o.kind]));
    if (!note.rated) {
      kids.push(el('p', { class: 'quiet' }, 'Unrated game. Your rating did not change.'));
    } else if (note.placement) {
      kids.push(
        el('p', { class: 'quiet' }, 'Your starting estimate'),
        el('p', { class: 't-rating' }, String(note.value)),
        el('p', { class: 'quiet' }, 'An estimate from games against these bots. Not a Chess.com, Lichess or official rating.'),
      );
    } else if (typeof note.change === 'number') {
      const words = note.change > 0 ? 'estimate, up ' + note.change : note.change < 0 ? 'estimate, down ' + -note.change : 'estimate, no change';
      kids.push(el('p', { class: 't-emph' }, String(note.value)), el('p', { class: 'quiet' }, words));
    }
    const done = el('button', { type: 'button', class: 'btn main-btn' }, 'Back to Play');
    done.addEventListener('click', () => ctx.back());
    kids.push(done);
    result.replaceChildren(el('div', { class: 'card' }, kids));
  }

  function kingSquare(chess, color) {
    for (const row of chess.board()) for (const p of row) if (p && p.type === 'k' && p.color === color) return p.square;
    return null;
  }

  function update() {
    const v = session.view();
    if (!v.rec) {
      if (status.textContent !== 'No game is open.') status.textContent = 'No game is open.';
      return;
    }
    const { rec, chess, bot } = v;
    const myTurn = rec.pending === 'me' && !v.thinking && !v.outcome;
    if (!myTurn) picked = null;
    const targets = picked ? legalTargets(chess, picked) : new Map();
    const lastUci = rec.moves[rec.moves.length - 1] || null;
    const slide = lastUci && rec.moves.length === lastPly + 1 ? { from: lastUci.slice(0, 2), to: lastUci.slice(2, 4) } : null;
    lastPly = rec.moves.length;
    const inCheck = chess.inCheck();
    board.update({
      chess,
      flipped: rec.side === 'b',
      last: lastUci ? [lastUci.slice(0, 2), lastUci.slice(2, 4)] : null,
      picked,
      targets,
      checkSquare: inCheck ? kingSquare(chess, chess.turn()) : null,
      slide,
      motion: motionOn(ctx.getSettings(), ctx.win),
      label: 'Chess board, you play ' + (rec.side === 'w' ? 'White' : 'Black') + ' against ' + bot.name,
    });
    const words = statusText({ rec, outcome: v.outcome, check: inCheck, thinking: v.thinking, botName: bot.name, engine: v.engine });
    if (status.textContent !== words) status.textContent = words;
    unrated.hidden = rec.rated;
    const taken = capturedPieces(chess);
    const mine = rec.side;
    const theirs = mine === 'w' ? 'b' : 'w';
    strip(botStrip, bot.name, String(bot.rating), capturedRow(taken[theirs], mine, bot.name));
    const estimate = ctx.getEstimate();
    strip(meStrip, 'You', estimate === null ? 'no estimate yet' : estimate + ' estimate', capturedRow(taken[mine], theirs, 'You'));
    renderNotice(v);
    renderResult(v);
  }

  function makeMove(uci) {
    const r = session.move(uci);
    if (!r.ok) picked = null;
    update();
  }

  function onSquare(sq) {
    const v = session.view();
    if (!v.rec || v.outcome || v.thinking || v.rec.pending !== 'me') return;
    const piece = v.chess.get(sq);
    if (picked) {
      const targets = legalTargets(v.chess, picked);
      if (targets.has(sq)) {
        const info = targets.get(sq);
        const from = picked;
        if (info.promotion) {
          ctx.openPromotion(v.rec.side, (type) => {
            picked = null;
            makeMove(from + sq + type);
          });
          return;
        }
        picked = null;
        makeMove(from + sq);
        return;
      }
    }
    picked = piece && piece.color === v.rec.side && picked !== sq ? sq : null;
    update();
  }

  // Stop listening when the screen is gone: the router calls root.teardown() when it replaces the screen, and a
  // session event that finds the root off the page unsubscribes too, but only after the root was on the page once (attached).
  // (An event before the screen is first put on the page, such as the bot starting, is not a sign it is gone.)
  let attached = false;
  const stop = session.subscribe(() => {
    if (root.isConnected) attached = true;
    else if (attached) {
      stop();
      return;
    }
    update();
  });
  root.teardown = stop;
  update();
  // The bot moves here if it is its turn (a new game with him as Black, or a game that was open when the page closed).
  session.ensureBotMove();
  return root;
}
