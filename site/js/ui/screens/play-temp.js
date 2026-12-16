// TEMPORARY Play tab content for T09: one button that starts a game against the 400 bot (and "Resume game"
// when one is open). T17 replaces this file with the real Play screen (rating, bot picker, side row).
import { el } from '../text.js';
import { willCount } from '../../core/game.js';

const SIDES = [['white', 'White'], ['black', 'Black'], ['random', 'Random']];
const BOT_ID = 'b0400';

// ctx = { titleBar, session, bots, getSettings(), setSetting(key, value), getRating(), openGame(), startGame(side) }
export function renderPlayTemp(ctx) {
  const view = ctx.session ? ctx.session.view() : null;
  const kids = [ctx.titleBar('Play', true)];
  if (!ctx.session || !ctx.bots) {
    kids.push(el('p', { class: 'quiet' }, 'Games need saved data and the bot list, and one of them is not available in this browser.'));
    return el('div', { class: 'page' }, kids);
  }
  const bot = ctx.bots.byId[BOT_ID];
  if (view.rec && !view.outcome) {
    const resume = el('button', { type: 'button', class: 'btn main-btn' }, 'Resume game');
    resume.addEventListener('click', () => ctx.openGame());
    kids.push(
      el('div', { class: 'card' }, el('p', { class: 'b' }, 'Game in progress'), el('p', { class: 'quiet' }, 'You vs ' + view.bot.name + (view.rec.pending === 'me' ? ', your move' : ''))),
      resume,
    );
    return el('div', { class: 'page' }, kids);
  }
  const current = ctx.getSettings().lastSide;
  const buttons = SIDES.map(([value, text]) => {
    const on = current === value;
    const b = el('button', { type: 'button', class: on ? 'btn sm on' : 'btn sm', 'aria-pressed': on ? 'true' : 'false', 'data-side': value }, text);
    b.addEventListener('click', () => {
      ctx.setSetting('lastSide', value);
      for (const other of row.querySelectorAll('button')) {
        const isOn = other.getAttribute('data-side') === value;
        other.className = isOn ? 'btn sm on' : 'btn sm';
        other.setAttribute('aria-pressed', isOn ? 'true' : 'false');
      }
    });
    return b;
  });
  const row = el('div', { class: 'seg' }, buttons);
  const rating = ctx.getRating();
  const counts = willCount(rating, bot.id);
  const start = el('button', { type: 'button', class: 'btn main-btn' }, 'Play the 400 bot');
  start.addEventListener('click', () => ctx.startGame(ctx.getSettings().lastSide));
  kids.push(
    el('div', { class: 'card' }, el('p', { class: 'b' }, bot.name + ' ' + bot.rating), el('p', { class: 'quiet' }, bot.how), counts ? (rating ? null : el('span', { class: 'chip neu' }, 'Placement game')) : el('span', { class: 'chip neu' }, 'Unrated')),
    el('p', { class: 'b' }, 'You play'),
    row,
    start,
    el('p', { class: 'quiet' }, 'This start screen is temporary. The bot picker comes later.'),
  );
  return el('div', { class: 'page' }, kids);
}
