// Tests the app shell's page rules (T08; PLAN 3.3, P-M4, P-L2) on made-up data:
//  - boot.js: bad saved settings (markup, a 10,000-character string, __proto__, a
//    number, and more) all give light and normal and touch no attribute,
//  - ui/text.js: el() refuses event, style and srcdoc attributes, other hrefs and
//    unknown tags; text is always text,
//  - ui/toast.js: 4.5 seconds, one at a time, words as text,
//  - ui/router.js: a sheet is one history entry, Back closes it before the screen,
//    Back never leaves the first screen,
//  - scripts/lib/page-rules.mjs (what `npm run check` runs): a missing or weakened
//    CSP, 'unsafe-, an inline script or style, an on...= attribute and each banned
//    call all fail, in a new file; the allow-list holds only the two old files.
// Run with `npm test`. Exits non-zero on any failure.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { runInNewContext } from 'node:vm';
import { fileURLToPath } from 'node:url';
import { checkHtml, checkJs, BANNED_CALLS, BANNED_CALL_ALLOW_LIST } from './lib/page-rules.mjs';
import { classesFor, THEME_CLASS, SIZE_CLASS } from '../site/js/ui/appearance.js';

const SITE = fileURLToPath(new URL('../site/', import.meta.url));
const BOOT_SRC = readFileSync(join(SITE, 'js', 'boot.js'), 'utf8');
const INDEX_HTML = readFileSync(join(SITE, 'index.html'), 'utf8');

let passed = 0;
const failed = [];
async function test(name, fn) {
  try {
    await fn();
    passed++;
    console.log('ok   ' + name);
  } catch (e) {
    failed.push(name);
    console.log('FAIL ' + name + '\n     ' + String(e && e.message).split('\n').slice(0, 6).join('\n     '));
  }
}

// ---------------------------------------------------------------- boot.js

// Runs boot.js on a made-up page. `raw` is what localStorage holds under the settings key.
// Records every class added and every other touch of the page element.
function runBoot({ raw, pathname = '/chess-trainer/', storageThrows = false }) {
  const classes = [];
  const touched = [];
  const keysAsked = [];
  const docEl = new Proxy({}, {
    get(_, k) {
      if (k === 'classList') return { add: (...c) => classes.push(...c), remove: () => touched.push('classList.remove'), toggle: () => touched.push('classList.toggle') };
      touched.push('get ' + String(k));
      return () => touched.push('call ' + String(k));
    },
    set(_, k) {
      touched.push('set ' + String(k));
      return true;
    },
  });
  const win = {
    location: { pathname },
    document: { documentElement: docEl },
    localStorage: {
      getItem: (k) => {
        keysAsked.push(k);
        if (storageThrows) throw new Error('blocked');
        return raw;
      },
    },
  };
  runInNewContext(BOOT_SRC, { window: win });
  return { classes, touched, keysAsked };
}

const LIGHT_NORMAL = ['theme-light', 'text-normal'];
const BAD_SETTINGS = {
  markup: JSON.stringify({ theme: '<img src=x onerror=alert(1)>', textSize: '"><script>alert(1)</script>' }),
  'markup that breaks out of a class name': JSON.stringify({ theme: 'dark" onclick="x', textSize: 'large x-y' }),
  'a 10,000-character string': JSON.stringify({ theme: 'd'.repeat(10000), textSize: 'l'.repeat(10000) }),
  'a 3,000-character string under the size limit': JSON.stringify({ theme: 'd'.repeat(3000), textSize: 'l'.repeat(1000) }),
  '__proto__ as the value': '{"theme":"__proto__","textSize":"__proto__"}',
  '__proto__ as a key holding good values': '{"__proto__":{"theme":"dark","textSize":"large"}}',
  'constructor and toString as values': '{"theme":"constructor","textSize":"toString"}',
  hasOwnProperty: '{"theme":"hasOwnProperty","textSize":"valueOf"}',
  'numbers as the values': '{"theme":1,"textSize":2}',
  'a number as the whole value': '5',
  'null as the whole value': 'null',
  'an array': '["dark","large"]',
  'a bare string': '"dark"',
  'not JSON': 'dark',
  'empty text': '',
  'arrays as the values': '{"theme":["dark"],"textSize":["large"]}',
  'objects as the values': '{"theme":{"toString":"dark"},"textSize":{"a":1}}',
  'wrong case and spaces': '{"theme":"Dark ","textSize":" LARGE"}',
  'booleans': '{"theme":true,"textSize":false}',
};

for (const [what, raw] of Object.entries(BAD_SETTINGS)) {
  await test(`boot: ${what} gives light and normal and touches no attribute`, () => {
    const r = runBoot({ raw });
    assert.deepEqual(r.classes, LIGHT_NORMAL);
    assert.deepEqual(r.touched, [], 'touched the page element: ' + r.touched.join(', '));
  });
}

await test('boot: a saved value over the size limit is ignored unread, even with good values in it', () => {
  const big = JSON.stringify({ theme: 'dark', textSize: 'large', padding: 'x'.repeat(10000) });
  assert.ok(big.length > 10000);
  const r = runBoot({ raw: big });
  assert.deepEqual(r.classes, LIGHT_NORMAL);
  assert.deepEqual(r.touched, []);
});

await test('boot: nothing saved gives light and normal', () => {
  const r = runBoot({ raw: null });
  assert.deepEqual(r.classes, LIGHT_NORMAL);
  assert.deepEqual(r.touched, []);
});

await test('boot: storage turned off (it throws) still gives light and normal', () => {
  const r = runBoot({ raw: 'x', storageThrows: true });
  assert.deepEqual(r.classes, LIGHT_NORMAL);
  assert.deepEqual(r.touched, []);
});

await test('boot: the exact values map to the fixed class names, all four ways', () => {
  const cases = [
    ['light', 'normal', ['theme-light', 'text-normal']],
    ['dark', 'normal', ['theme-dark', 'text-normal']],
    ['light', 'large', ['theme-light', 'text-large']],
    ['dark', 'large', ['theme-dark', 'text-large']],
  ];
  for (const [theme, textSize, want] of cases) {
    const r = runBoot({ raw: JSON.stringify({ theme, textSize, gradesOn: true }) });
    assert.deepEqual(r.classes, want, `${theme} ${textSize}`);
    assert.deepEqual(r.touched, []);
  }
});

await test('boot: one bad value does not spoil the good one next to it', () => {
  assert.deepEqual(runBoot({ raw: '{"theme":"dark","textSize":"<b>"}' }).classes, ['theme-dark', 'text-normal']);
  assert.deepEqual(runBoot({ raw: '{"theme":"<b>","textSize":"large"}' }).classes, ['theme-light', 'text-large']);
});

await test('boot: reads the key of the live address and of localhost', () => {
  assert.deepEqual(runBoot({ raw: null, pathname: '/chess-trainer/' }).keysAsked, ['chessTrainer:chess-trainer:v2.settings']);
  assert.deepEqual(runBoot({ raw: null, pathname: '/' }).keysAsked, ['chessTrainer:local:v2.settings']);
  assert.deepEqual(runBoot({ raw: null, pathname: '/index.html' }).keysAsked, ['chessTrainer:local:v2.settings']);
  assert.deepEqual(runBoot({ raw: null, pathname: '/chess trainer/' }).keysAsked, ['chessTrainer:other:v2.settings']);
});

await test('boot: its tables agree with ui/appearance.js, for good and bad values', () => {
  const values = ['light', 'dark', 'normal', 'large', 'x', '__proto__', '', 7, null, undefined, ['dark']];
  for (const theme of values) {
    for (const textSize of values) {
      const raw = JSON.stringify({ theme, textSize });
      const c = classesFor({ theme, textSize });
      assert.deepEqual(runBoot({ raw }).classes, [c.theme, c.size], raw);
    }
  }
  assert.deepEqual(Object.values(THEME_CLASS).sort(), ['theme-dark', 'theme-light']);
  assert.deepEqual(Object.values(SIZE_CLASS).sort(), ['text-large', 'text-normal']);
});

await test('boot: the file never writes a stored value anywhere but the lookup', () => {
  // The only thing handed to classList.add is a value read out of the two tables.
  const adds = BOOT_SRC.match(/classList\.add\([^;]*;/g) || [];
  assert.equal(adds.length, 1);
  assert.match(adds[0], /pick\(THEME_CLASS/);
  assert.match(adds[0], /pick\(SIZE_CLASS/);
  for (const bad of ['className', '.style', 'setAttribute', 'innerHTML']) assert.ok(!BOOT_SRC.includes(bad), 'boot.js uses ' + bad);
});

// ---------------------------------------------------------------- a tiny page, for text.js, the toast and the router

class FakeNode {
  constructor(tag) {
    this.tag = tag;
    this.attrs = new Map();
    this.children = [];
    this.text = null;
    this.parent = null;
  }
  setAttribute(k, v) {
    this.attrs.set(k, String(v));
  }
  append(...nodes) {
    for (const n of nodes) {
      this.children.push(n);
      if (n instanceof FakeNode) n.parent = this;
    }
  }
  set textContent(v) {
    this.text = String(v);
    this.children = [];
  }
  get textContent() {
    return this.text;
  }
  remove() {
    if (this.parent) this.parent.children = this.parent.children.filter((c) => c !== this);
    this.parent = null;
  }
}
globalThis.document = {
  createElement: (tag) => new FakeNode(tag),
  createTextNode: (s) => ({ textNode: String(s) }),
};
const { el, rich, esc, ALLOWED_HREFS } = await import('../site/js/ui/text.js');
const { createToast, TOAST_MS } = await import('../site/js/ui/toast.js');
const { createRouter } = await import('../site/js/ui/router.js');

// ---------------------------------------------------------------- text.js

await test('text: el() refuses on... attributes, any case', () => {
  for (const name of ['onclick', 'onerror', 'onload', 'onClick', 'ONLOAD', 'onmouseover', 'onfocus']) {
    assert.throws(() => el('div', { [name]: 'alert(1)' }), /event attributes are refused/, name);
  }
});

await test('text: el() refuses style, in any case', () => {
  for (const name of ['style', 'STYLE', 'Style']) assert.throws(() => el('div', { [name]: 'color:red' }), /style attribute is refused/, name);
});

await test('text: el() refuses srcdoc (and any attribute that is not on the list)', () => {
  for (const name of ['srcdoc', 'SRCDOC', 'src', 'action', 'formaction', 'xlink:href', 'x"y', 'a b', 'is', 'contenteditable']) {
    assert.throws(() => el('div', { [name]: '<b>x</b>' }), /not allowed/, name);
  }
  assert.throws(() => el('div', JSON.parse('{"__proto__":"x"}')), /not allowed/);
});

await test('text: el() refuses every href except the About source link', () => {
  for (const href of ['javascript:alert(1)', 'JaVaScRiPt:alert(1)', 'data:text/html,<b>', 'https://evil.example/', 'http://github.com/', '/relative', '#x', 'https://github.com/elreydiegofernando-collab/chess-trainer/', '']) {
    assert.throws(() => el('a', { href }), /href is allowed only/, href);
  }
  assert.throws(() => el('div', { href: ALLOWED_HREFS[0] }), /href is allowed only/);
  assert.throws(() => el('a', { href: 5 }), /href is allowed only/);
  const a = el('a', { href: ALLOWED_HREFS[0] }, 'Source');
  assert.equal(a.attrs.get('href'), ALLOWED_HREFS[0]);
  assert.equal(a.attrs.get('rel'), 'noopener noreferrer');
});

await test('text: el() refuses tags that can run or load things', () => {
  for (const tag of ['script', 'iframe', 'img', 'object', 'embed', 'style', 'link', 'meta', 'svg', 'form', 'input', '', 'DIV', 5, null]) {
    assert.throws(() => el(tag, null), /tag is not allowed/, String(tag));
  }
});

await test('text: el() refuses odd attrs arguments', () => {
  assert.throws(() => el('div', ['class', 'x']), /attrs must be/);
  assert.throws(() => el('div', 'class'), /attrs must be/);
});

await test('text: words are text, never markup', () => {
  const evil = '<img src=x onerror=alert(1)><script>alert(2)</script>';
  const n = el('p', null, evil);
  assert.equal(n.textContent, evil);
  assert.equal(n.children.length, 0);
  const m = el('p', { title: evil, 'data-x': evil }, 'a', evil, 3);
  assert.equal(m.attrs.get('title'), evil);
  assert.deepEqual(m.children.map((c) => c.textNode), ['a', evil, '3']);
});

await test('text: allowed attributes pass; false, null and undefined are skipped; true is empty', () => {
  const b = el('button', { type: 'button', class: 'btn sm', 'aria-pressed': 'true', 'aria-label': 'Settings', 'data-tab': 'play', disabled: true, hidden: false, id: null, title: undefined }, 'Go');
  assert.deepEqual([...b.attrs.entries()], [['type', 'button'], ['class', 'btn sm'], ['aria-pressed', 'true'], ['aria-label', 'Settings'], ['data-tab', 'play'], ['disabled', '']]);
  assert.equal(b.textContent, 'Go');
});

await test('text: children can be nodes, arrays, and skipped values', () => {
  const inner = el('span', null, 'x');
  const outer = el('div', null, [inner, [null, false, undefined]], 'tail');
  assert.equal(outer.children.length, 2);
  assert.equal(outer.children[0], inner);
  assert.equal(outer.children[1].textNode, 'tail');
});

await test('text: rich() builds bold parts as text and refuses bad parts', () => {
  const nodes = rich([{ t: 'Control the ' }, { t: 'center <b>', b: true }, { t: ' first' }]);
  assert.equal(nodes.length, 3);
  assert.equal(nodes[0].textNode, 'Control the ');
  assert.equal(nodes[1].tag, 'strong');
  assert.equal(nodes[1].textContent, 'center <b>');
  assert.throws(() => rich('x'), /array/);
  assert.throws(() => rich([{ t: 5 }]), /string t/);
  assert.throws(() => rich([null]), /string t/);
  assert.throws(() => rich([{ t: 'a', b: 'yes' }]), /true or false/);
});

await test('text: esc() escapes & < > " and the apostrophe', () => {
  assert.equal(esc(`<a href="x" onclick='y'>&</a>`), '&lt;a href=&quot;x&quot; onclick=&#39;y&#39;&gt;&amp;&lt;/a&gt;');
  assert.equal(esc(5), '5');
});

// ---------------------------------------------------------------- toast.js

await test('toast: shows for 4.5 seconds, as text, one at a time', () => {
  assert.equal(TOAST_MS, 4500);
  const root = new FakeNode('div');
  const timers = [];
  const toast = createToast({ root, schedule: (fn, ms) => { const t = { fn, ms, canceled: false }; timers.push(t); return () => { t.canceled = true; }; } });
  const first = toast.show('<b>Saved</b>');
  assert.equal(first.textContent, '<b>Saved</b>');
  assert.equal(first.children.length, 0);
  assert.equal(root.children.length, 1);
  assert.equal(timers[0].ms, 4500);
  toast.show('Second');
  assert.equal(root.children.length, 1, 'a new toast replaces the old one');
  assert.equal(timers[0].canceled, true);
  timers[0].fn(); // a stale timer must not remove the new toast
  assert.equal(root.children.length, 1);
  timers[1].fn();
  assert.equal(root.children.length, 0);
});

await test('toast: the page has a polite live region for it', () => {
  assert.match(INDEX_HTML, /id="toast-root"[^>]*role="status"[^>]*aria-live="polite"/);
});

// ---------------------------------------------------------------- router.js

function fakeBrowser() {
  const listeners = [];
  const states = [{ before: 'an earlier page' }];
  let idx = 0;
  const fire = () => listeners.forEach((f) => f({ state: states[idx] }));
  const history = {
    pushState(s) { states.length = idx + 1; states.push(s); idx += 1; },
    replaceState(s) { states[idx] = s; },
    go(n) {
      const t = idx + n;
      if (t < 0 || t >= states.length) return;
      idx = t;
      fire();
    },
    back() { this.go(-1); },
  };
  return {
    win: { history, addEventListener: (type, f) => type === 'popstate' && listeners.push(f) },
    fire,
    get idx() { return idx; },
    get length() { return states.length; },
    plant(state) { states[idx] = state; },
  };
}
function makeRouter() {
  const b = fakeBrowser();
  const views = [];
  const roots = { play: 'play-home', training: 'training-home', lessons: 'lessons-home' };
  const router = createRouter({ win: b.win, rootOf: (t) => roots[t], onView: (e, { how }) => views.push({ screen: e.screen, tab: e.tab, sheet: e.sheet && e.sheet.id, uid: e.uid, how }) });
  router.start('play');
  return { b, views, router };
}
const last = (v) => v[v.length - 1];

await test('router: a sheet is its own history entry, and Back closes it before the screen', () => {
  const { b, views, router } = makeRouter();
  const startUid = last(views).uid;
  router.push('sample');
  const sampleUid = last(views).uid;
  assert.notEqual(sampleUid, startUid);
  router.openSheet('settings');
  assert.equal(last(views).sheet, 'settings');
  assert.equal(last(views).uid, sampleUid, 'the screen under the sheet is the same one');
  router.back();
  assert.equal(last(views).sheet, null);
  assert.equal(last(views).screen, 'sample', 'Back closed the sheet and stayed on the screen');
  assert.equal(last(views).uid, sampleUid);
  router.back();
  assert.equal(last(views).screen, 'play-home');
  assert.equal(b.idx, 1);
});

await test('router: Back from the first screen never leaves the app', () => {
  const { b, views, router } = makeRouter();
  const n = views.length;
  router.back();
  assert.equal(last(views).screen, 'play-home');
  assert.ok(views.length > n);
  assert.equal(b.idx, 1, 'the first screen was put back on top');
  router.back();
  router.back();
  assert.equal(b.idx, 1);
  assert.equal(last(views).screen, 'play-home');
});

await test('router: only one sheet at a time', () => {
  const { b, router } = makeRouter();
  router.openSheet('settings');
  const len = b.length;
  router.openSheet('settings');
  assert.equal(b.length, len);
});

await test('router: a tab remembers its screen; the open tab goes to its first screen', () => {
  const { b, views, router } = makeRouter();
  router.selectTab('lessons');
  assert.equal(last(views).screen, 'lessons-home');
  assert.equal(last(views).how, 'tab');
  router.push('sample');
  assert.equal(last(views).tab, 'lessons');
  router.selectTab('lessons'); // the open tab: first screen
  assert.equal(last(views).screen, 'lessons-home');
  router.push('sample');
  const sampleUid = last(views).uid;
  assert.ok(sampleUid);
  router.back();
  router.selectTab('play');
  assert.equal(last(views).screen, 'play-home');
  assert.equal(last(views).tab, 'play');
  router.selectTab('lessons');
  assert.equal(last(views).screen, 'lessons-home');
  assert.equal(b.idx, 1, 'switching tabs does not pile up history');
});

await test('router: a tab tap is ignored while a sheet is open', () => {
  const { views, router } = makeRouter();
  router.openSheet('settings');
  const n = views.length;
  router.selectTab('training');
  assert.equal(views.length, n);
});

await test('router: an entry the page does not know is left alone', () => {
  const { b, views, router } = makeRouter();
  const n = views.length;
  b.plant({ ctIndex: 99 });
  b.fire();
  assert.equal(views.length, n);
  b.plant({ somebody: 'else' });
  b.fire();
  assert.equal(views.length, n);
  assert.equal(router.current().screen, 'play-home');
});

// ---------------------------------------------------------------- the page rules `npm run check` enforces

function walkJs(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) out.push(...walkJs(full));
    else if (name.endsWith('.js')) out.push({ path: relative(SITE, full).split(sep).join('/'), text: readFileSync(full, 'utf8') });
  }
  return out;
}
const SITE_JS = walkJs(join(SITE, 'js'));
const swap = (from, to) => {
  assert.ok(INDEX_HTML.includes(from), 'the test cannot find: ' + from);
  return INDEX_HTML.replace(from, to);
};
const CSP_META = INDEX_HTML.match(/<meta http-equiv="Content-Security-Policy"[^>]*>/)[0];

await test('page rules: today\'s index.html and site/js pass', () => {
  assert.deepEqual(checkHtml(INDEX_HTML), []);
  assert.deepEqual(checkJs(SITE_JS), []);
});

await test('page rules: the CSP is exactly the one in PRD 10', () => {
  const content = CSP_META.match(/content="([^"]*)"/)[1];
  assert.equal(content, "default-src 'none'; script-src 'self'; worker-src 'self'; connect-src 'self'; img-src 'self' data:; style-src 'self'; font-src 'self'; manifest-src 'self'; base-uri 'none'; form-action 'none'; object-src 'none'");
});

await test('page rules: a missing CSP fails', () => {
  const p = checkHtml(swap(CSP_META, ''));
  assert.ok(p.some((m) => /Content-Security-Policy <meta> must be the first tag/.test(m)), p.join('\n'));
  assert.ok(p.some((m) => /is missing/.test(m)));
});

await test('page rules: a CSP that is not first in <head> fails', () => {
  const moved = swap(CSP_META, '').replace('<meta name="referrer"', CSP_META + '\n    <meta name="referrer"');
  const html = moved.replace('<head>', '<head>\n    <meta name="viewport" content="width=device-width" />');
  const p = checkHtml(html);
  assert.ok(p.some((m) => /must be the first tag/.test(m)), p.join('\n'));
});

await test('page rules: a weakened CSP fails (each way)', () => {
  const weak = [
    ["script-src 'self'", "script-src 'self' 'unsafe-inline'"],
    ["script-src 'self'", "script-src 'self' 'unsafe-eval'"],
    ["script-src 'self'", "script-src *"],
    ["script-src 'self'", "script-src 'self' https://cdn.example"],
    ["default-src 'none'", "default-src *"],
    ["style-src 'self'", "style-src 'self' 'unsafe-inline'"],
    ["connect-src 'self'", "connect-src *"],
    ["img-src 'self' data:", "img-src *"],
    ["object-src 'none'", "object-src 'self'"],
    ["base-uri 'none'", "base-uri 'self'"],
    ["form-action 'none'", "form-action 'self'"],
    ["; object-src 'none'", ''],
    ["; base-uri 'none'", ''],
    ["default-src 'none'; ", ''],
    ["; object-src 'none'", "; object-src 'none'; frame-src *"],
  ];
  for (const [from, to] of weak) {
    const p = checkHtml(swap(from, to));
    assert.ok(p.length > 0, `not caught: ${from} -> ${to}`);
  }
});

await test("page rules: any 'unsafe- on the CSP fails with its own message", () => {
  for (const word of ["'unsafe-inline'", "'unsafe-eval'", "'unsafe-hashes'"]) {
    const p = checkHtml(swap("script-src 'self'", `script-src 'self' ${word}`));
    assert.ok(p.some((m) => /CSP holds an 'unsafe-/.test(m)), word + ': ' + p.join('\n'));
  }
});

await test("page rules: 'wasm-unsafe-eval' on script-src is the one allowed addition", () => {
  assert.deepEqual(checkHtml(swap("script-src 'self'", "script-src 'self' 'wasm-unsafe-eval'")), []);
});

await test('page rules: a missing referrer meta fails', () => {
  const p = checkHtml(swap('<meta name="referrer" content="no-referrer" />', ''));
  assert.ok(p.some((m) => /referrer/.test(m)), p.join('\n'));
});

await test('page rules: an inline script fails', () => {
  for (const tag of ['<script>alert(1)</script>', '<script type="module">import("./x.js")</script>', '<SCRIPT>x</SCRIPT>']) {
    const p = checkHtml(swap('<noscript>', tag + '<noscript>'));
    assert.ok(p.some((m) => /inline <script>/.test(m)), tag + ': ' + p.join('\n'));
  }
  const both = checkHtml(swap('<script src="js/boot.js"></script>', '<script src="js/boot.js">alert(1)</script>'));
  assert.ok(both.some((m) => /also holds inline code/.test(m)), both.join('\n'));
});

await test('page rules: an inline style or style attribute fails', () => {
  assert.ok(checkHtml(swap('</head>', '<style>body{color:red}</style></head>')).some((m) => /<style> tag/.test(m)));
  assert.ok(checkHtml(swap('<div class="band"', '<div style="color:red" class="band"')).some((m) => /inline style attribute/.test(m)));
  assert.ok(checkHtml(swap('<div class="band"', "<div STYLE='x' class=\"band\"")).some((m) => /inline style attribute/.test(m)));
});

await test('page rules: an on...= attribute fails', () => {
  for (const attr of ['onclick="x()"', 'onload=x', "onerror='x'", 'ONCLICK="x"']) {
    const p = checkHtml(swap('<div class="band"', `<div ${attr} class="band"`));
    assert.ok(p.some((m) => /event attribute/.test(m)), attr);
  }
});

await test('page rules: a srcdoc attribute fails', () => {
  assert.ok(checkHtml(swap('<noscript>', '<iframe srcdoc="<b>x</b>"></iframe><noscript>')).some((m) => /srcdoc/.test(m)));
});

await test('page rules: a comment mentioning script or style does not count, a real one in a comment does not hide', () => {
  assert.deepEqual(checkHtml(swap('<noscript>', '<!-- <script>alert(1)</script> <style>x</style> --><noscript>')), []);
});

const PLANTED = {
  innerHTML: 'el.innerHTML = x;',
  outerHTML: 'el.outerHTML = x;',
  insertAdjacentHTML: "el.insertAdjacentHTML('beforeend', x);",
  'document.write': 'document.write(x);',
  'document.writeln': 'document . writeln(x);',
  DOMParser: 'new DOMParser().parseFromString(x, "text/html");',
  createContextualFragment: 'range.createContextualFragment(x);',
  setHTMLUnsafe: 'el.setHTMLUnsafe(x);',
  srcdoc: 'frame.srcdoc = x;',
  'new Function': "const f = new Function('return 1');",
  'setTimeout with a string': "setTimeout('go()', 10);",
  'setTimeout with a template string': 'window.setTimeout(`go()`, 10);',
  'setInterval with a string': 'setInterval("go()", 10);',
};
await test('page rules: each banned call fails in a new file', () => {
  for (const [name, code] of Object.entries(PLANTED)) {
    const p = checkJs([{ path: 'js/ui/new-screen.js', text: 'export const a = 1;\n' + code + '\n' }]);
    assert.equal(p.length, 1, name + ': ' + p.join('\n'));
    assert.match(p[0], /js\/ui\/new-screen\.js:2: uses /);
  }
  assert.equal(Object.keys(PLANTED).length >= BANNED_CALLS.length, true);
});

await test('page rules: every banned name in the plan is on the list', () => {
  const names = BANNED_CALLS.map(([n]) => n).join(' | ');
  for (const w of ['innerHTML', 'outerHTML', 'insertAdjacentHTML', 'document.write', 'DOMParser', 'createContextualFragment', 'setHTMLUnsafe', 'srcdoc', 'new Function', 'setTimeout']) {
    assert.ok(names.includes(w), w);
  }
});

await test('page rules: a function passed to setTimeout is fine', () => {
  assert.deepEqual(checkJs([{ path: 'js/ui/x.js', text: 'setTimeout(() => go(), 10); setTimeout(go, 10); window.setInterval(fn, 5);' }]), []);
});

await test('page rules: the allow-list is the two old files, by exact path', () => {
  assert.deepEqual([...BANNED_CALL_ALLOW_LIST], ['js/app.js', 'js/learn.js']);
  const code = 'el.innerHTML = x;';
  assert.equal(checkJs([{ path: 'js/app.js', text: code }, { path: 'js/learn.js', text: code }]).length, 0);
  for (const path of ['js/ui/app.js', 'js/app.js.bak.js', 'js/ui/learn.js', 'js/main.js', 'app.js']) {
    assert.equal(checkJs([{ path, text: code }]).length, 1, path);
  }
});

await test('page rules: check.mjs runs both rule sets on the real site', () => {
  const src = readFileSync(new URL('./check.mjs', import.meta.url), 'utf8');
  assert.match(src, /from '\.\/lib\/page-rules\.mjs'/);
  assert.match(src, /checkHtml\(html\)/);
  assert.match(src, /checkJs\(jsFiles\)/);
  assert.match(src, /problems\.push\(msg\)/);
});

await test('page rules: the shell page loads boot.js first, before any style sheet, and no old app file', () => {
  const boot = INDEX_HTML.indexOf('js/boot.js');
  const css = INDEX_HTML.indexOf('rel="stylesheet"');
  assert.ok(boot > 0 && css > 0 && boot < css);
  for (const old of ['js/app.js', 'js/learn.js', 'styles.css']) assert.ok(!INDEX_HTML.includes(old), 'the new shell loads ' + old);
});

delete globalThis.document;

console.log(`\n${passed} passed, ${failed.length} failed`);
if (failed.length) {
  console.log('Failed: ' + failed.join('; '));
  process.exit(1);
}
