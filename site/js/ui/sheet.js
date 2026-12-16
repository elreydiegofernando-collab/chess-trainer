// Sheets: a rounded panel over a scrim, a title row with a 44 px Done or Close
// button (spec section 3). On a laptop (900 px or wider) css draws it as a
// centered dialog 480 wide. The sheet is a dialog: it traps focus, Escape closes
// it, and the page under it is made inert. Closing is always asked of the router
// (onRequestClose), because a sheet is a history entry: Back and the Done button
// do the same thing.
import { el } from './text.js';

const FOCUSABLE = 'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

// root: where the sheet goes. inertTargets: the page parts to switch off while it is open.
export function createSheetHost({ root, inertTargets = [], onRequestClose }) {
  let open = null; // { wrap, opener }

  function trapTab(ev, panel) {
    if (ev.key !== 'Tab') return;
    const items = [...panel.querySelectorAll(FOCUSABLE)];
    if (items.length === 0) {
      ev.preventDefault();
      panel.focus();
      return;
    }
    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement;
    if (ev.shiftKey && (active === first || active === panel)) {
      ev.preventDefault();
      last.focus();
    } else if (!ev.shiftKey && active === last) {
      ev.preventDefault();
      first.focus();
    } else if (!panel.contains(active)) {
      ev.preventDefault();
      first.focus();
    }
  }

  return {
    isOpen() {
      return open !== null;
    },
    // def: { title, doneLabel = 'Done', build(body, params) }. build fills the body (and may redraw it later).
    // params are the ones the screen gave to openSheet (a sheet that needs none gets {}).
    show(def, params) {
      if (open) this.hide();
      const opener = document.activeElement;
      const scrim = el('div', { class: 'scrim' });
      const done = el('button', { type: 'button', class: 'btn sm txt sheet-done' }, def.doneLabel || 'Done');
      const body = el('div', { class: 'sheet-body' });
      const panel = el(
        'div',
        { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': def.title, tabindex: '-1' },
        el('div', { class: 'grab', 'aria-hidden': 'true' }),
        el('div', { class: 'shead' }, el('h2', { class: 't-emph' }, def.title), done),
        body,
      );
      const wrap = el('div', { class: 'sheet-layer' }, scrim, panel);
      scrim.addEventListener('click', () => onRequestClose());
      done.addEventListener('click', () => onRequestClose());
      panel.addEventListener('keydown', (ev) => {
        if (ev.key === 'Escape') {
          ev.preventDefault();
          onRequestClose();
          return;
        }
        trapTab(ev, panel);
      });
      def.build(body, params || {});
      for (const t of inertTargets) t.setAttribute('inert', '');
      root.append(wrap);
      open = { wrap, opener };
      done.focus();
    },
    hide() {
      if (!open) return;
      const { wrap, opener } = open;
      open = null;
      wrap.remove();
      for (const t of inertTargets) t.removeAttribute('inert');
      if (opener && opener.isConnected && typeof opener.focus === 'function') opener.focus();
    },
  };
}
