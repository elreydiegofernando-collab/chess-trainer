// The "Update available" banner (PLAN 2.5, spec: banner under the header).
// It shows only while a new version waits (js/sw-register.js) AND the person is on a
// tab's first screen with no sheet open. Never in a game, practice game, lesson, test
// or review item: the app tells it where the person is through setFirstScreen().
// The words always go in as text.
import { el } from './text.js';

export const UPDATE_TEXT = 'Update available, tap to update';

// `getApi()` returns window.chessTrainerUpdate, or undefined when this browser has no worker.
export function createUpdateBanner({ root, getApi }) {
  let firstScreen = false;
  let node = null;
  let subscribed = false;

  function ready() {
    const api = getApi();
    return Boolean(api && api.isReady());
  }

  function refresh() {
    const api = getApi();
    if (api && !subscribed && typeof api.onChange === 'function') {
      subscribed = true;
      api.onChange(refresh);
    }
    const show = firstScreen && ready();
    if (show && !node) {
      node = el('button', { type: 'button', class: 'btn main-btn update-banner' }, UPDATE_TEXT);
      node.addEventListener('click', () => {
        const a = getApi();
        if (a) a.apply();
      });
      root.append(node);
    } else if (!show && node) {
      node.remove();
      node = null;
    }
  }

  return {
    // True on a tab's first screen with no sheet open; false anywhere else.
    setFirstScreen(value) {
      firstScreen = Boolean(value);
      refresh();
    },
    isShown: () => node !== null,
  };
}
