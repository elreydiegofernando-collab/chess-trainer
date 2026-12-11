// The tab bar (bottom on a phone, a left rail at 900 px or wider). Three tabs.
// The open tab has three cues besides color: a filled icon, a bold label, and a
// bar along its edge (the bar is drawn by css from the is-open class). The text
// inside each button is its accessible name; the icon is hidden from readers.
import { el } from './text.js';

// Icon pairs: [open (filled), closed (outline)]. U+FE0E asks for the text look, not an emoji.
export const TABS = Object.freeze([
  { id: 'play', label: 'Play', icons: ['♞︎', '♘︎'] },
  { id: 'training', label: 'Training', icons: ['◉︎', '◎︎'] },
  { id: 'lessons', label: 'Lessons', icons: ['■︎', '□︎'] },
]);

export function createTabbar({ root, onSelect }) {
  const buttons = new Map();
  for (const t of TABS) {
    const icon = el('span', { class: 'tab-ic', 'aria-hidden': 'true' }, t.icons[1]);
    const label = el('span', { class: 'tab-label' }, t.label);
    const b = el('button', { type: 'button', class: 'tab', 'data-tab': t.id }, icon, label);
    b.addEventListener('click', () => onSelect(t.id));
    buttons.set(t.id, { b, icon });
    root.append(b);
  }
  return {
    // Marks the open tab: aria-current, the class, the filled icon.
    setOpen(id) {
      for (const t of TABS) {
        const { b, icon } = buttons.get(t.id);
        const open = t.id === id;
        b.classList.toggle('is-open', open);
        if (open) b.setAttribute('aria-current', 'page');
        else b.removeAttribute('aria-current');
        icon.textContent = t.icons[open ? 0 : 1];
      }
    },
  };
}
