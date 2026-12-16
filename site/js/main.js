// Starts the app: reads the saved settings, mounts the tab bar, the router, the
// sheet host and the toast. The three tab screens below are placeholders; the
// real screens replace them from T09 on (each one is registered in SCREENS).
//
// Storage here is limited to reading and writing the settings key (`v2.settings`)
// through js/core/storage.js. The v1 to v2 upgrade is not run from here yet.
import { createStorage } from './core/storage.js';
import { defaultSettings } from './core/schema.js';
import { el } from './ui/text.js';
import { createRouter } from './ui/router.js';
import { TABS, createTabbar } from './ui/tabbar.js';
import { createSheetHost } from './ui/sheet.js';
import { createToast } from './ui/toast.js';
import { createUpdateBanner } from './ui/update-banner.js';
import { applyAppearance, startAppearance } from './ui/appearance.js';
import { buildSettings } from './ui/settings-sheet.js';
import { loadBots, chooseMove } from './core/bots.js';
import { engine } from './engine.js';
import { createSession } from './core/game.js';
import { renderGame } from './ui/screens/game.js';
import { renderPlayTemp } from './ui/screens/play-temp.js';
import { buildPromotion, PROMOTION_TITLE } from './ui/promotion.js';

const byId = (id) => document.getElementById(id);
const shell = byId('shell');
const tabbarRoot = byId('tabbar');
const screenRoot = byId('screen');

const toast = createToast({ root: byId('toast-root') });
// "Update available": shown only on a tab's first screen (see onView).
const updateBanner = createUpdateBanner({ root: byId('update-root'), getApi: () => window.chessTrainerUpdate });

// ---- settings: the one key this ticket reads and writes ----
let store = null;
try {
  store = createStorage({
    backend: window.localStorage,
    pathname: location.pathname,
    onEvent: (ev) => {
      // A failed save of the game is shown by the game screen, with its own Try again.
      if (ev && ev.type === 'saveFailed' && ev.key === 'v2.settings') toast.show('Could not save your settings.');
    },
  });
} catch (_) {
  store = null; // storage is turned off in this browser; settings last until reload
}
// A good read is applied. Any other result leaves the classes boot.js set (see startAppearance).
let settings = startAppearance(document.documentElement, store ? store.read('v2.settings') : null, defaultSettings());

const SETTING_KEYS = ['theme', 'textSize', 'lastSide'];
function setSetting(key, value) {
  if (!SETTING_KEYS.includes(key)) return;
  settings = { ...settings, [key]: value };
  applyAppearance(document.documentElement, settings);
  if (!store) {
    toast.show('Saved data is turned off in this browser, so this change lasts until you reload.');
    return;
  }
  store.write('v2.settings', settings);
}

// ---- bots and the game session ----
let bots = null;
try {
  bots = await loadBots();
} catch (_) {
  bots = null; // the Play screen says the list is not available
}
const session = store && bots ? createSession({ store, bots, chooseMove, engine, online: () => navigator.onLine !== false }) : null;
const sheetActions = { promote: null }; // the game screen sets this while a promotion sheet is open
const readRating = () => {
  if (!store) return null;
  const r = store.read('v2');
  return r.status === 'ok' ? r.value.progress.rating : null;
};

// ---- screens and sheets ----
const ROOT_SCREEN = { play: 'play-home', training: 'training-home', lessons: 'lessons-home' };
const rootOf = (tab) => ROOT_SCREEN[tab];

function titleBar(text, withGear) {
  return el(
    'div',
    { class: 'titlebar' },
    el('h1', { class: 't-title', tabindex: '-1' }, text),
    withGear ? gearButton() : null,
  );
}
function gearButton() {
  const b = el('button', { type: 'button', class: 'icb', 'aria-label': 'Settings' }, '⚙︎');
  b.addEventListener('click', () => router.openSheet('settings'));
  return b;
}

// Placeholder tab screen (T08 only): a title with the gear, and a way to reach a second screen.
function placeholderHome(tab) {
  const label = TABS.find((t) => t.id === tab).label;
  const open = el('button', { type: 'button', class: 'btn main-btn' }, 'Open a sample screen');
  open.addEventListener('click', () => router.push('sample', {}));
  return el(
    'div',
    { class: 'page' },
    titleBar(label, true),
    el('p', { class: 'quiet' }, 'This screen is a placeholder. The real ' + label + ' screen comes in a later step.'),
    open,
  );
}

// Placeholder second-level screen (T08 only): tab bar hidden, a Back button, and a sheet to try.
function placeholderSample() {
  const back = el('button', { type: 'button', class: 'back' }, el('span', { 'aria-hidden': 'true' }, '‹'), ' Back');
  back.addEventListener('click', () => router.back());
  const sheet = el('button', { type: 'button', class: 'btn main-btn' }, 'Open settings');
  sheet.addEventListener('click', () => router.openSheet('settings'));
  return el(
    'div',
    { class: 'page' },
    el('div', { class: 'titlebar' }, back),
    el('h1', { class: 't-title', tabindex: '-1' }, 'Sample screen'),
    el('p', { class: 'quiet' }, 'The tab bar is hidden here, as on a game screen. Back leaves this screen.'),
    sheet,
  );
}

function renderGameScreen() {
  return renderGame({
    session,
    getSettings: () => settings,
    getEstimate: () => {
      const r = readRating();
      return r ? Math.round(r.value) : null;
    },
    back: () => router.back(),
    openPromotion: (color, onPick) => {
      sheetActions.promote = onPick;
      router.openSheet('promotion', { color });
    },
    win: window,
  });
}

function renderPlay() {
  return renderPlayTemp({
    titleBar,
    session,
    bots,
    getSettings: () => settings,
    setSetting,
    getRating: readRating,
    openGame: () => router.push('game', {}),
    startGame: (side) => {
      session.start({ botId: 'b0400', side });
      router.push('game', {});
    },
  });
}

const SCREENS = {
  'play-home': { render: renderPlay },
  game: { render: renderGameScreen, hideTabs: true },
  'training-home': { render: () => placeholderHome('training') },
  'lessons-home': { render: () => placeholderHome('lessons') },
  sample: { render: placeholderSample, hideTabs: true },
};

const SHEETS = {
  promotion: {
    title: PROMOTION_TITLE,
    build: (body, params) => {
      const color = params.color === 'b' ? 'b' : 'w';
      buildPromotion(body, {
        color,
        onPick: (type) => {
          const act = sheetActions.promote;
          sheetActions.promote = null;
          router.back(); // closes the sheet; the screen stays
          if (act) act(type);
        },
      });
    },
  },
  settings: {
    title: 'Settings',
    build: (body) => buildSettings(body, { getSettings: () => settings, setSetting }),
  },
};

// ---- wiring ----
const tabbar = createTabbar({ root: tabbarRoot, onSelect: (id) => router.selectTab(id) });
const sheets = createSheetHost({
  root: byId('sheet-root'),
  inertTargets: [tabbarRoot, screenRoot],
  onRequestClose: () => router.back(),
});

let shownUid = null;
function onView(entry, { how }) {
  if (entry.uid !== shownUid) {
    const def = SCREENS[entry.screen];
    shownUid = entry.uid;
    for (const old of screenRoot.children) if (typeof old.teardown === 'function') old.teardown(); // a screen stops listening
    screenRoot.replaceChildren(def.render(entry.params));
    screenRoot.scrollTop = 0;
    shell.classList.toggle('no-tabs', Boolean(def.hideTabs));
    tabbar.setOpen(entry.tab);
    if (how === 'push' || how === 'pop') {
      const h = screenRoot.querySelector('h1');
      if (h) h.focus();
    }
  }
  updateBanner.setFirstScreen(entry.screen === rootOf(entry.tab) && !entry.sheet);
  if (entry.sheet && !sheets.isOpen()) sheets.show(SHEETS[entry.sheet.id], entry.sheet.params);
  else if (!entry.sheet && sheets.isOpen()) sheets.hide();
}

const router = createRouter({ win: window, rootOf, onView });
router.start('play');

// A game that was open when the page closed comes back on its screen; if it was the bot's turn the
// screen asks for the bot's move, once (the session guards that).
if (session) {
  const open = session.open();
  if (open.status === 'ok') {
    router.push('game', {});
    if (!open.over) toast.show('Back in your game');
  } else if (open.status === 'corrupt') {
    toast.show('Your saved game could not be read, so it was left alone.');
  }
}
