// Registers the offline worker and watches for a new version (PLAN 2.5).
// Runs wherever the browser allows a worker (the live site, and localhost for
// checking). The worker never takes over by itself: a new version waits, this
// file notices, and the app shows "Update available, tap to update" on a tab's
// first screen (js/ui/update-banner.js). The tap sends SKIP_WAITING; when the
// new worker takes control the page reloads once.
//
// The state is published as window.chessTrainerUpdate (isReady, onChange, apply).
// This is a file of its own because the page's CSP allows no inline script.
(function () {
  'use strict';
  if (!('serviceWorker' in navigator) || !window.isSecureContext) return;

  var waiting = null; // the worker that is installed and waiting, or null
  var tapped = false; // the person asked for the update
  var reloaded = false;
  var listeners = [];

  function changed() {
    listeners.slice().forEach(function (fn) {
      try {
        fn();
      } catch (e) {
        // One broken listener must not stop the others.
      }
    });
  }
  function setWaiting(worker) {
    waiting = worker;
    changed();
  }

  window.chessTrainerUpdate = {
    isReady: function () {
      return waiting !== null;
    },
    onChange: function (fn) {
      listeners.push(fn);
    },
    apply: function () {
      if (!waiting || tapped) return;
      tapped = true;
      waiting.postMessage({ type: 'SKIP_WAITING' });
    },
  };

  // The page reloads only after a tap, and only once. A first install also takes
  // control (clients.claim), and that must not reload the page.
  navigator.serviceWorker.addEventListener('controllerchange', function () {
    // Another tab's tap activated the new worker: nothing is waiting here any more,
    // so the banner goes (a tap would post to a worker that is already active).
    if (!tapped && waiting) setWaiting(null);
    if (!tapped || reloaded) return;
    reloaded = true;
    location.reload();
  });

  function track(worker) {
    function look() {
      if (worker.state === 'installed' && navigator.serviceWorker.controller) setWaiting(worker);
      else if ((worker.state === 'redundant' || worker.state === 'activated') && waiting === worker) setWaiting(null);
    }
    worker.addEventListener('statechange', look);
    look();
  }

  function watch(reg) {
    // A waiting worker counts only when an older worker controls this page: a
    // first install has nothing to update from.
    if (reg.waiting && navigator.serviceWorker.controller) setWaiting(reg.waiting);
    // The browser's own update check can start the new worker before the load
    // event, so updatefound has already fired: follow one that is installing now.
    if (reg.installing) track(reg.installing);
    reg.addEventListener('updatefound', function () {
      if (reg.installing) track(reg.installing);
    });
  }

  window.addEventListener('load', function () {
    navigator.serviceWorker.register('sw.js').then(watch, function () {
      // The app works without the offline copy.
    });
  });
})();
