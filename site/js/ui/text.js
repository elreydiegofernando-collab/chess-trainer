// Showing text safely (PLAN 2.6, P-L2). Screens build their page with el(), which
// sets text and a short list of known attributes and nothing else: no markup
// strings, no event attributes, no inline style, no frames. Every refusal is a
// thrown error, so a mistake shows up in a test and never reaches the page.
//
// Tags and attribute names are allow-lists (default deny). A later ticket that
// needs another tag or attribute adds it here, on purpose, with a test.

// The one outside link a screen may build: the About source link (PLAN 2.6).
// T20 adds the license and source links About needs, here and nowhere else.
export const ALLOWED_HREFS = Object.freeze(['https://github.com/elreydiegofernando-collab/chess-trainer']);

const TAGS = new Set([
  'div', 'span', 'p', 'h1', 'h2', 'h3', 'h4', 'ul', 'ol', 'li', 'button', 'a', 'nav', 'main',
  'section', 'header', 'footer', 'label', 'strong', 'b', 'em', 'small',
]);
const PLAIN_ATTRS = new Set(['class', 'id', 'role', 'type', 'title', 'tabindex', 'href', 'hidden', 'disabled', 'for', 'name', 'value', 'lang']);
const ARIA_OR_DATA = /^(?:aria-[a-z]{3,30}|data-[a-z0-9-]{1,40})$/;

function checkTag(tag) {
  if (typeof tag !== 'string' || !TAGS.has(tag)) throw new TypeError('el: the tag is not allowed: ' + String(tag).slice(0, 20));
}

function checkAttr(tag, name, value) {
  if (typeof name !== 'string') throw new TypeError('el: an attribute name must be a string');
  const n = name.toLowerCase();
  if (/^on/.test(n)) throw new TypeError('el: event attributes are refused: ' + n.slice(0, 20));
  if (n === 'style') throw new TypeError('el: the style attribute is refused');
  if (!PLAIN_ATTRS.has(n) && !ARIA_OR_DATA.test(n)) throw new TypeError('el: the attribute is not allowed: ' + n.slice(0, 20));
  if (n === 'href') {
    if (tag !== 'a' || typeof value !== 'string' || !ALLOWED_HREFS.includes(value)) throw new TypeError('el: href is allowed only for the About source link');
  }
  return n;
}

// el(tag, attrs, ...children): attrs may be null. A child is a string (shown as
// text), a node, an array of those, or null/false/undefined (skipped).
export function el(tag, attrs, ...children) {
  checkTag(tag);
  const clean = [];
  if (attrs !== null && attrs !== undefined) {
    if (typeof attrs !== 'object' || Array.isArray(attrs)) throw new TypeError('el: attrs must be an object or null');
    for (const name of Object.keys(attrs)) {
      const value = attrs[name];
      const n = checkAttr(tag, name, value);
      if (value === false || value === null || value === undefined) continue;
      clean.push([n, value === true ? '' : String(value)]);
    }
  }
  const node = document.createElement(tag);
  for (const [n, v] of clean) node.setAttribute(n, v);
  if (tag === 'a' && clean.some(([n]) => n === 'href')) node.setAttribute('rel', 'noopener noreferrer');
  const flat = children.flat(Infinity).filter((c) => c !== null && c !== undefined && c !== false);
  if (flat.length === 1 && typeof flat[0] === 'string') {
    node.textContent = flat[0];
  } else {
    for (const c of flat) node.append(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c);
  }
  return node;
}

// rich(parts): lesson captions from `{ t, b }` parts (t = the words, b = bold).
// Returns an array of nodes to pass to el() as children. Words are text, always.
export function rich(parts) {
  if (!Array.isArray(parts)) throw new TypeError('rich: parts must be an array');
  return parts.map((p) => {
    if (p === null || typeof p !== 'object' || typeof p.t !== 'string') throw new TypeError('rich: each part needs a string t');
    if (p.b !== undefined && typeof p.b !== 'boolean') throw new TypeError('rich: b must be true or false');
    return p.b ? el('strong', null, p.t) : document.createTextNode(p.t);
  });
}

// Escapes & < > " ' for any text that must go into a template (new code should not need it).
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ESC[c]);
}
