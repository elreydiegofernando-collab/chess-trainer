// Tests the seed page's guards (T07; security review P-H1). The page logic in
// tools/seed-v1/seed.js is plain functions on a storage-like object, so it runs
// here against the in-memory storage. Run with `npm test`.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FakeStorage } from './lib/fake-storage.mjs';
import { hashString as coreHash } from '../site/js/core/schema.js';
import { V1_KEY as CORE_V1, WHY_KEY } from '../site/js/core/storage.js';
import * as seedMod from '../tools/seed-v1/seed.js';

const { SEED_V1, V1_KEY, hostRefused, seed, removeSeed, readBack, hashString } = seedMod;
const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const OK_HOST = 'localhost';
const OTHER = '{"other":"app"}';

let passed = 0;
const failed = [];
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log('ok   ' + name);
  } catch (e) {
    failed.push(name);
    console.log('FAIL ' + name + '\n     ' + String(e && e.message).split('\n').slice(0, 6).join('\n     '));
  }
}
const WHY = 'chessTrainer.whyFolded';
function phone(v1 = null, why = null) {
  const f = new FakeStorage();
  f.plant('someOtherApp.key', OTHER);
  if (v1 !== null) f.plant(V1_KEY, v1);
  if (why !== null) f.plant(WHY, why);
  f.resetOps();
  return f;
}

test('the seed is a self-contained copy of the made-up fixture', () => {
  assert.equal(SEED_V1, read('../test/fixtures/v1-full.json'));
  assert.equal(V1_KEY, CORE_V1);
  assert.equal(WHY, WHY_KEY);
  assert.equal(seedMod.WHY_KEY, undefined); // the page does not know the fold flag at all
  assert.equal(Object.keys(JSON.parse(SEED_V1).srs).filter((k) => k.startsWith('spz:')).length, 6);
  assert.ok(JSON.parse(SEED_V1).mistakes.length > 30);
});

test('seed puzzles: each side matches the side to move on its board, and the prompt says the same', () => {
  const puzzles = JSON.parse(SEED_V1).puzzles;
  assert.ok(puzzles.length >= 4);
  for (const q of puzzles) {
    assert.equal(q.side, q.fen.split(' ')[1], q.id);
    assert.ok(q.prompt.startsWith(q.side === 'w' ? 'White' : 'Black'), q.id);
  }
});

test('the seed page loads nothing from site/ and imports nothing', () => {
  const js = read('../tools/seed-v1/seed.js');
  const html = read('../tools/seed-v1/index.html');
  assert.ok(!/^\s*import\s/m.test(js), 'seed.js imports');
  assert.ok(!/import\s*\(/.test(js), 'seed.js imports dynamically');
  assert.ok(!/site\//.test(js.replace(/^\s*\/\/.*$/gm, '')), 'seed.js points into site/');
  for (const m of html.matchAll(/\b(?:src|href)="([^"]*)"/g)) assert.ok(/^[A-Za-z0-9._-]+$/.test(m[1]), 'not a sibling file: ' + m[1]);
});

test('hash: the seed page hash equals the core hash', () => {
  for (const s of ['', 'a', SEED_V1, 'x'.repeat(5000), 'café ☃']) assert.equal(hashString(s), coreHash(s));
});

// ---- guard 1: the host ----
test('guard 1: refuses on any host ending github.io (case, trailing dot, extra labels), and on no host', () => {
  for (const h of ['github.io', 'someone.github.io', 'SOMEONE.GitHub.IO', 'a.b.github.io', 'someone.github.io.', 'x-github.io', '', undefined, null]) {
    assert.ok(hostRefused(h), 'not refused: ' + h);
  }
  for (const h of ['localhost', '127.0.0.1', 'home.example.test', 'github.io.example.test']) assert.equal(hostRefused(h), null, h);
});

test('guard 1: on a refused host no action touches storage at all', () => {
  const f = phone(SEED_V1, '1');
  for (const fn of [seed, removeSeed, readBack]) {
    const r = fn(f, 'someone.github.io');
    assert.equal(r.ok, false);
  }
  assert.deepEqual(f.ops, []);
  assert.equal(f.getItem(V1_KEY), SEED_V1);
  const g = phone();
  assert.equal(seed(g, 'someone.github.io').ok, false);
  assert.equal(g.getItem(V1_KEY), null);
});

// ---- guard 2: write only when no v1 ----
test('guard 2: writes v1 only, never the fold flag, on a phone with none', () => {
  const f = phone();
  const r = seed(f, OK_HOST);
  assert.equal(r.ok, true);
  assert.equal(f.getItem(V1_KEY), SEED_V1);
  assert.equal(f.getItem(WHY_KEY), null);
  assert.deepEqual(f.keysTouched(), [V1_KEY]);
  assert.equal(f.getItem('someOtherApp.key'), OTHER);
});

test('guard 2: never writes when a v1 exists, whatever it holds', () => {
  for (const existing of ['{"real":"progress"}', SEED_V1, '', '{']) {
    const f = phone(existing, '0');
    const r = seed(f, OK_HOST);
    assert.equal(r.ok, false);
    assert.deepEqual(f.ops, [], 'wrote something over: ' + existing.slice(0, 8));
    assert.equal(f.getItem(V1_KEY), existing);
    assert.equal(f.getItem(WHY_KEY), '0');
  }
});

test('guard 2: an existing fold flag is not touched when seeding', () => {
  const f = phone(null, '0');
  assert.equal(seed(f, OK_HOST).ok, true);
  assert.equal(f.getItem(WHY_KEY), '0');
  assert.ok(!f.keysTouched().includes(WHY_KEY));
});

test('guard 2: a full storage is reported truthfully, not thrown', () => {
  const f = new FakeStorage({ quota: 100 });
  const r = seed(f, OK_HOST);
  assert.equal(r.ok, false);
  assert.equal(r.text, 'Storage refused the write, so nothing was written.');
  assert.equal(f.getItem(V1_KEY), null);
});

// ---- guard 3: remove only the exact seed ----
test('guard 3: removes v1 only when it matches the seed byte for byte', () => {
  const f = phone(null, '1');
  seed(f, OK_HOST);
  f.resetOps();
  assert.equal(removeSeed(f, OK_HOST).ok, true);
  assert.equal(f.getItem(V1_KEY), null);
  assert.equal(f.getItem(WHY_KEY), '1'); // the fold flag is never deleted
  assert.deepEqual(f.keysTouched(), [V1_KEY]);
  assert.equal(f.getItem('someOtherApp.key'), OTHER);
  assert.equal(f.clearCalled, false);
});

test('guard 3: one changed byte, a trailing space or newline, or a different v1 is never removed', () => {
  const variants = [
    SEED_V1 + ' ', SEED_V1 + '\n', ' ' + SEED_V1, SEED_V1.slice(0, -1), SEED_V1.replace('"n":7', '"n":8'),
    SEED_V1.toUpperCase(), '{"real":"progress"}', '', SEED_V1.replace('hang', 'hanG'),
  ];
  for (const v of variants) {
    const f = phone(v, '1');
    const r = removeSeed(f, OK_HOST);
    assert.equal(r.ok, false);
    assert.deepEqual(f.ops, []);
    assert.equal(f.getItem(V1_KEY), v);
    assert.equal(f.getItem(WHY_KEY), '1');
  }
});

test('guard 3: with no v1 there is nothing to remove, and nothing is touched', () => {
  const f = phone(null, '1');
  assert.equal(removeSeed(f, OK_HOST).ok, false);
  assert.deepEqual(f.ops, []);
});

// ---- guard 4: read back shows length and hash only ----
test('guard 4: read back prints the length and the hash, never the content', () => {
  const f = phone(SEED_V1);
  const r = readBack(f, OK_HOST);
  assert.equal(r.ok, true);
  assert.ok(r.text.includes('length ' + SEED_V1.length));
  assert.ok(r.text.includes(coreHash(SEED_V1)));
  for (const piece of ['puzzles', 'mistakes', 'srs', 'learned', 'fen', 'idea', 'hang', SEED_V1.slice(0, 40)]) assert.ok(!r.text.includes(piece), 'content leaked: ' + piece);
  assert.ok(r.text.length < 120);
  assert.deepEqual(f.ops, []);
  const real = '{"puzzles":[{"idea":"SECRETWORDS"}]}';
  const g = phone(real);
  const r2 = readBack(g, OK_HOST);
  assert.ok(!r2.text.includes('SECRETWORDS') && !r2.text.includes('puzzles'));
  assert.ok(r2.text.includes('length ' + real.length));
  assert.equal(readBack(phone(), OK_HOST).text, 'No old data here.');
});

// ---- page rules and the host name ----
test('page rules: the page has no inline script or style, no event attributes, and a CSP first in head', () => {
  const html = read('../tools/seed-v1/index.html');
  assert.ok(!/<script(?![^>]*\bsrc=)[^>]*>/i.test(html), 'inline script');
  assert.ok(!/<style/i.test(html), 'style element');
  assert.ok(!/\sstyle\s*=/i.test(html), 'style attribute');
  assert.ok(!/\son[a-z]+\s*=/i.test(html), 'event attribute');
  const head = html.slice(html.indexOf('<head>'));
  assert.ok(/<head>\s*<meta http-equiv="Content-Security-Policy"/.test(head), 'CSP is not the first thing in head');
  assert.ok(!/unsafe-/.test(html));
});

test('page rules: seed.js sets text with textContent only (no HTML-building calls)', () => {
  const js = read('../tools/seed-v1/seed.js').replace(/^\s*\/\/.*$/gm, '');
  for (const banned of ['innerHTML', 'outerHTML', 'insertAdjacentHTML', 'document.write', 'eval(', 'new Function', 'setAttribute', 'createContextualFragment']) {
    assert.ok(!js.includes(banned), 'uses ' + banned);
  }
  assert.ok(js.includes('textContent'));
  assert.ok(!/localStorage\.clear|\.clear\s*\(/.test(js), 'calls clear()');
  assert.ok(!/fetch\s*\(|XMLHttpRequest|sendBeacon|WebSocket/.test(js), 'uses the network');
});

test('the guard never names a host (only the suffix of the public pages)', () => {
  for (const f of ['../tools/seed-v1/seed.js', '../tools/seed-v1/index.html']) {
    const src = read(f);
    assert.ok(!/[A-Za-z0-9-]+\.github\.io/.test(src), f + ' names a github.io host');
    assert.ok(!/\.ts\.net|https?:\/\//.test(src), f + ' names a host or a URL');
    assert.ok(!/\b(?:\d{1,3}\.){3}\d{1,3}\b/.test(src), f + ' holds an address');
  }
});

console.log(`\n${passed} passed, ${failed.length} failed`);
if (failed.length) {
  console.log('Failed: ' + failed.join('; '));
  process.exit(1);
}
