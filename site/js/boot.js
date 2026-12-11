// Applies the saved theme and text size before the first paint (PLAN 2.3, P-M4).
// A classic script, loaded before the style sheets, so a saved dark theme never
// flashes light.
//
// Any page on this address can write the settings key, so nothing stored is
// trusted: only the exact values light, dark, normal and large are looked up in
// a fixed table, and only the fixed class name from the table is ever used. A
// stored value is never copied into a class name, a style or an attribute.
// Anything else (markup, a huge string, a number, a trick name) gives light and
// normal. Keep the two tables in step with js/ui/appearance.js (a test checks).
(function () {
  'use strict';
  var THEME_CLASS = Object.create(null);
  THEME_CLASS.light = 'theme-light';
  THEME_CLASS.dark = 'theme-dark';
  var SIZE_CLASS = Object.create(null);
  SIZE_CLASS.normal = 'text-normal';
  SIZE_CLASS.large = 'text-large';
  var MAX_RAW = 4096; // real settings are far smaller; anything bigger is ignored unread

  function has(obj, key) {
    return Object.prototype.hasOwnProperty.call(obj, key);
  }
  function pick(table, value, fallback) {
    return typeof value === 'string' && has(table, value) ? table[value] : table[fallback];
  }
  // Same rule as namespaceFor() in js/core/storage.js: the first path segment.
  function namespace(pathname) {
    var parts = String(pathname || '/').split('/');
    var seg = parts[1] || '';
    var name = 'local';
    if (seg && (parts.length > 2 || seg.indexOf('.') === -1)) name = /^[A-Za-z0-9._-]{1,64}$/.test(seg) ? seg : 'other';
    return 'chessTrainer:' + name + ':';
  }

  var theme;
  var size;
  try {
    var raw = window.localStorage.getItem(namespace(window.location.pathname) + 'v2.settings');
    if (typeof raw === 'string' && raw.length <= MAX_RAW) {
      var s = JSON.parse(raw);
      if (s !== null && typeof s === 'object' && !Array.isArray(s)) {
        theme = has(s, 'theme') ? s.theme : undefined;
        size = has(s, 'textSize') ? s.textSize : undefined;
      }
    }
  } catch (e) {
    // storage blocked or not JSON: the defaults below
  }
  try {
    window.document.documentElement.classList.add(pick(THEME_CLASS, theme, 'light'), pick(SIZE_CLASS, size, 'normal'));
  } catch (e) {
    // nothing to do: the style sheets default to light and normal
  }
})();
