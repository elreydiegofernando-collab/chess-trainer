// Registers the offline worker. Only on HTTPS (the live site), so a run on this
// computer always loads fresh files. Registration only: the "Update available"
// banner comes with T15. This is a file of its own because the page's CSP allows
// no inline script.
(function () {
  'use strict';
  if (!('serviceWorker' in navigator) || location.protocol !== 'https:') return;
  window.addEventListener('load', function () {
    navigator.serviceWorker.register('sw.js').catch(function () {
      // The app works without the offline copy.
    });
  });
})();
