// The settings sheet (spec G2). T08 builds only Theme and Text size; the other
// rows (grades, motion, rating, backup, restore, about) come with their tickets.
// `getSettings()` gives the current settings object; `setSetting(key, value)`
// applies and saves one change (the caller maps and stores it).
import { el } from './text.js';

const ROWS = [
  { key: 'theme', label: 'Theme', options: [['light', 'Light'], ['dark', 'Dark']] },
  { key: 'textSize', label: 'Text size', options: [['normal', 'Normal'], ['large', 'Large']] },
];

export function buildSettings(body, { getSettings, setSetting }) {
  function draw() {
    const s = getSettings();
    const rows = ROWS.map((r) => {
      const buttons = r.options.map(([value, text]) => {
        const on = s[r.key] === value;
        const b = el('button', { type: 'button', class: on ? 'btn sm on' : 'btn sm', 'aria-pressed': on ? 'true' : 'false' }, on ? el('span', { 'aria-hidden': 'true' }, '✓') : null, (on ? ' ' : '') + text);
        b.addEventListener('click', () => {
          setSetting(r.key, value);
          draw();
          // The redraw replaced the button; keep the keyboard where it was.
          const again = body.querySelector('[data-row="' + r.key + '"] [aria-pressed="true"]');
          if (again) again.focus();
        });
        return b;
      });
      return el('div', { class: 'srow', 'data-row': r.key }, el('span', { class: 'b' }, r.label), el('span', { class: 'seg' }, buttons));
    });
    body.replaceChildren(...rows);
  }
  draw();
}
