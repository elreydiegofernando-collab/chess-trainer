// The toast: one short message that stays 4.5 seconds (PLAN 3.3 T08, PRD 5.2.4).
// The container is a polite live region that exists from the start, so a screen
// reader announces each new message. One toast at a time: a new one replaces the
// old one. The words always go in as text.
import { el } from './text.js';

export const TOAST_MS = 4500;

// `schedule(fn, ms)` returns a cancel function; tests pass a fake clock.
const realSchedule = (fn, ms) => {
  const id = setTimeout(fn, ms);
  return () => clearTimeout(id);
};

export function createToast({ root, schedule = realSchedule, ms = TOAST_MS }) {
  let current = null;
  let cancel = null;

  function clear() {
    if (cancel) cancel();
    cancel = null;
    if (current) current.remove();
    current = null;
  }

  return {
    show(message) {
      clear();
      const node = el('div', { class: 'toast' }, String(message));
      root.append(node);
      current = node;
      cancel = schedule(() => {
        if (current === node) clear();
      }, ms);
      return node;
    },
    hide: clear,
  };
}
