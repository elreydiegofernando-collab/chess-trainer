// Kill switch for Chess Trainer (PLAN 2.5, 5.10). Never part of a normal release.
// It is copied over site/sw.js only when a bad version is stuck on a phone, and it
// is put back by the next commit.
//
// What it does: installs at once, deletes this app's caches (both families named for
// /chess-trainer/, and today's 12-digit ones), unregisters itself, and sends every
// request to the network. It does NOT reload open pages: a reload would run the
// page's sw-register.js, which registers a worker again, and that is a loop. The
// next open loads from the network instead.
//
// The VERSION line below is only there so `npm run check` and the deploy workflow's
// stamp step accept this file in place of site/sw.js; it is never used.
const VERSION = 'dev';
const PREFIX = 'chess-trainer|/chess-trainer/|';
const OLD_NAME = /^chess-trainer-[0-9a-f]{12}$/;

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k.startsWith(PREFIX) || OLD_NAME.test(k)).map((k) => caches.delete(k)));
      await self.registration.unregister();
    })()
  );
});

self.addEventListener('fetch', (event) => {
  event.respondWith(fetch(event.request));
});
