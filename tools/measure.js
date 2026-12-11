// The measuring snippet for gate 10 (PLAN T08; SCREEN-SPEC section 9). Never deployed.
//
// How to use: open the app in Chrome, open the console (F12), paste this whole
// file, press Enter. Do it again after each screen or state (light and dark).
//
// It prints two lists and returns { text, targets }:
//   text:    visible text under 16 px, except inside the closed list the owner
//            approved: .chip, .tab-label, .coord, .badge. The goal is 0 rows.
//   targets: buttons and links smaller than 44 x 44, for a second look. (A row
//            is not always wrong: the spec lists exceptions, for example the
//            board squares. Read each one.)
(function () {
  'use strict';
  var ALLOWED = '.chip, .tab-label, .coord, .badge';
  var SKIP_TAGS = { SCRIPT: 1, STYLE: 1, NOSCRIPT: 1, TEMPLATE: 1 };

  function visible(node) {
    var cs = getComputedStyle(node);
    if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) return false;
    var r = node.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  }
  function ownText(node) {
    var t = '';
    for (var i = 0; i < node.childNodes.length; i++) {
      if (node.childNodes[i].nodeType === 3) t += node.childNodes[i].nodeValue;
    }
    return t.replace(/\s+/g, ' ').trim();
  }
  function describe(node) {
    var d = node.tagName.toLowerCase();
    if (node.id) d += '#' + node.id;
    if (typeof node.className === 'string' && node.className.trim()) d += '.' + node.className.trim().split(/\s+/).join('.');
    return d;
  }

  var text = [];
  var targets = [];
  var all = document.body.querySelectorAll('*');
  for (var i = 0; i < all.length; i++) {
    var node = all[i];
    if (SKIP_TAGS[node.tagName] || !visible(node)) continue;
    var own = ownText(node);
    if (own) {
      var size = parseFloat(getComputedStyle(node).fontSize);
      if (size < 16 && !node.closest(ALLOWED)) text.push({ size: size, element: describe(node), text: own.slice(0, 40) });
    }
    if (node.matches('button, a[href], [role="button"], [role="switch"], [role="tab"]')) {
      var r = node.getBoundingClientRect();
      if (r.width < 43.5 || r.height < 43.5) {
        targets.push({ width: Math.round(r.width * 10) / 10, height: Math.round(r.height * 10) / 10, element: describe(node), text: (node.textContent || node.getAttribute('aria-label') || '').trim().slice(0, 40) });
      }
    }
  }

  console.log('Text under 16 px (outside .chip, .tab-label, .coord, .badge): ' + text.length + ' rows');
  if (text.length) console.table(text);
  console.log('Targets under 44 x 44 (read each one against the spec exceptions): ' + targets.length + ' rows');
  if (targets.length) console.table(targets);
  return { text: text, targets: targets };
})();
