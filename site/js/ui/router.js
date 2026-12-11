// Screens and sheets as browser history entries (PLAN 3.3 T08, spec section 3).
// Every screen and every sheet pushes one entry, so Back closes a sheet before it
// leaves a screen, and an edge swipe does the same. The address never changes.
//
// entries[i] belongs to the history state { ctIndex: i }. Entry 0 is a guard: the
// app never lets Back run off the first screen (it pushes the first screen again),
// so Back never exits the app and a game is never lost to it.
//
// An entry is { tab, screen, params, uid, sheet }. `sheet` is null, or
// { id, params } when a sheet is open on top of that screen. A sheet entry keeps
// the screen's uid, so closing it does not redraw the screen underneath.

export function createRouter({ win, rootOf, onView }) {
  const hist = win.history;
  let entries = [];
  let pos = 0;
  let uidCounter = 0;
  const memory = Object.create(null); // tab -> the last screen entry (no sheet) seen in that tab
  let started = false;

  const stamp = (i) => ({ ctIndex: i });
  const makeEntry = (tab, screen, params) => ({ tab, screen, params: params || {}, uid: ++uidCounter, sheet: null });
  const rootEntry = (tab) => makeEntry(tab, rootOf(tab), {});

  function show(how) {
    const e = entries[pos];
    if (!e.sheet) memory[e.tab] = e;
    onView(e, { how });
  }

  function onPop(ev) {
    const i = ev.state && Number.isInteger(ev.state.ctIndex) ? ev.state.ctIndex : -1;
    if (i === 0) {
      // Back off the first screen: put the first screen back and stay.
      entries.length = 2;
      hist.pushState(stamp(1), '');
      pos = 1;
      show('pop');
    } else if (i > 0 && entries[i]) {
      pos = i;
      show('pop');
    } else {
      // An entry this page does not know (a reload left it, or someone else made it).
      hist.replaceState(stamp(pos), '');
    }
  }

  function push(entry, how) {
    entries.length = pos + 1;
    entries.push(entry);
    pos += 1;
    hist.pushState(stamp(pos), '');
    show(how);
  }

  function replace(entry, how) {
    entries[pos] = entry;
    hist.replaceState(stamp(pos), '');
    show(how);
  }

  return {
    start(tab) {
      if (started) return;
      started = true;
      entries = [{ guard: true }, rootEntry(tab)];
      pos = 1;
      hist.replaceState(stamp(0), '');
      hist.pushState(stamp(1), '');
      win.addEventListener('popstate', onPop);
      show('start');
    },
    current() {
      return entries[pos];
    },
    // Opens a new screen on top of the current one.
    push(screen, params) {
      const cur = entries[pos];
      push(makeEntry(cur.tab, screen, params), 'push');
    },
    // Opens a sheet over the current screen (the screen stays as it is).
    openSheet(id, params) {
      const cur = entries[pos];
      if (cur.sheet) return;
      push({ tab: cur.tab, screen: cur.screen, params: cur.params, uid: cur.uid, sheet: { id, params: params || {} } }, 'sheet');
    },
    // One step back: closes the sheet if one is open, else leaves the screen.
    back() {
      hist.back();
    },
    // A tab was tapped. A different tab: its remembered screen. The open tab: its first screen.
    selectTab(tab) {
      const cur = entries[pos];
      if (cur.sheet) return;
      if (tab !== cur.tab) {
        const mem = memory[tab] || rootEntry(tab);
        replace(makeEntry(mem.tab, mem.screen, mem.params), 'tab');
        return;
      }
      if (cur.screen === rootOf(tab)) return;
      // Walk down through this tab's own entries to its first screen.
      let j = pos;
      while (j > 1 && entries[j].tab === tab && entries[j].screen !== rootOf(tab)) j -= 1;
      if (j >= 1 && entries[j].tab === tab && entries[j].screen === rootOf(tab) && j < pos) {
        memory[tab] = entries[j];
        hist.go(j - pos);
      } else {
        const root = rootEntry(tab);
        memory[tab] = root;
        replace(root, 'tab');
      }
    },
  };
}
