// Tests storage v2 and the v1 upgrade (T07; PLAN 2.4) on made-up data in an
// in-memory storage. Run with `npm test`. Exits non-zero on any failure.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FakeStorage } from './lib/fake-storage.mjs';
import { createStorage, namespaceFor, V1_KEY, WHY_KEY, SIZE_CAP, CORRUPT_CAP } from '../site/js/core/storage.js';
import { runUpgrade, markUpgradeNoteShown } from '../site/js/core/upgrade.js';
import {
  MISTAKE_TAGS, MISTAKE_CATEGORIES, RESTORE_ID, hashString, validateKey, emptyProgress, defaultSettings, CAPS, KEYS, PROTECTED_KEYS,
} from '../site/js/core/schema.js';
import { TAG_INFO } from '../site/js/why.js';

const fixture = (n) => readFileSync(new URL('../test/fixtures/' + n, import.meta.url), 'utf8');
const NOW = Date.UTC(2026, 11, 11, 15, 0, 0);
const LIVE = '/chess-trainer/';
const FOREIGN_KEY = 'someOtherApp.settings';
const FOREIGN_VAL = '{"made":"up"}';
const OTHER_NS_KEY = 'chessTrainer:other-app:v2';
const OTHER_NS_VAL = '{"other":"namespace"}';
const norm = (x) => JSON.parse(JSON.stringify(x));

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

// A phone with v1 (and the fold flag) plus a foreign key and another namespace.
function setup({ v1 = null, why = null, quota, failWrite, blocked, pathname = LIVE } = {}) {
  const fake = new FakeStorage({ quota, failWrite, blocked });
  if (v1 !== null) fake.plant(V1_KEY, v1);
  if (why !== null) fake.plant(WHY_KEY, why);
  fake.plant(FOREIGN_KEY, FOREIGN_VAL);
  fake.plant(OTHER_NS_KEY, OTHER_NS_VAL);
  const events = [];
  const store = createStorage({ backend: fake, pathname, now: () => NOW, onEvent: (e) => events.push(e) });
  fake.resetOps();
  return { fake, store, events };
}

// The v1 guard: same strings, never written, never deleted, nothing outside the namespace touched, no clear.
function assertV1Untouched(fake, store, v1, why) {
  assert.equal(fake.getItem(V1_KEY), v1, 'v1 string changed');
  assert.equal(fake.getItem(WHY_KEY), why, 'whyFolded changed');
  assert.equal(fake.clearCalled, false, 'clear() was called');
  for (const op of fake.ops) {
    assert.ok(op.key.startsWith(store.ns), 'touched a key outside the namespace: ' + op.op + ' ' + op.key.slice(0, 20));
  }
  assert.equal(fake.getItem(FOREIGN_KEY), FOREIGN_VAL);
  assert.equal(fake.getItem(OTHER_NS_KEY), OTHER_NS_VAL);
}

async function oldStoreRead(fake, tag) {
  globalThis.localStorage = fake;
  try {
    const m = await import(new URL('../site/js/store.js', import.meta.url).href + '?' + tag);
    return m.getStore();
  } finally {
    delete globalThis.localStorage;
  }
}

const FULL = fixture('v1-full.json');
const FULL_OBJ = JSON.parse(FULL);

// ---------- namespace ----------
await test('namespace: live path, localhost root, preview path, odd paths', () => {
  assert.equal(namespaceFor('/chess-trainer/'), 'chessTrainer:chess-trainer:');
  assert.equal(namespaceFor('/chess-trainer/index.html'), 'chessTrainer:chess-trainer:');
  assert.equal(namespaceFor('/chess-trainer'), 'chessTrainer:chess-trainer:');
  assert.equal(namespaceFor('/'), 'chessTrainer:local:');
  assert.equal(namespaceFor('/index.html'), 'chessTrainer:local:');
  assert.equal(namespaceFor('/preview/'), 'chessTrainer:preview:');
  assert.equal(namespaceFor('/a b/'), 'chessTrainer:other:');
  assert.equal(namespaceFor(undefined), 'chessTrainer:local:');
});

// ---------- the upgrade ----------
await test('upgrade: full v1 carried, dropped items gone, unknown tag counted, v1 untouched', async () => {
  const { fake, store } = setup({ v1: FULL, why: '1' });
  const r = runUpgrade(store, { now: () => NOW });
  assert.equal(r.status, 'done');
  assert.equal(r.kind, 'carried');
  assertV1Untouched(fake, store, FULL, '1');
  const v2 = store.read('v2');
  assert.equal(v2.status, 'ok');
  const p = norm(v2.value.progress);
  assert.deepEqual(p.puzzles, FULL_OBJ.puzzles);
  assert.deepEqual(p.tips, FULL_OBJ.tips);
  assert.deepEqual(p.stats, FULL_OBJ.stats);
  const wantSrs = Object.fromEntries(Object.entries(FULL_OBJ.srs).filter(([k]) => k.startsWith('ppz:')));
  assert.equal(Object.keys(wantSrs).length, 3);
  assert.deepEqual(p.srs, wantSrs);
  assert.ok(!Object.keys(p.srs).some((k) => k.startsWith('concept:') || k.startsWith('spz:')));
  const wantMistakes = FULL_OBJ.mistakes.filter((m) => MISTAKE_TAGS.includes(m.t));
  assert.equal(wantMistakes.length, MISTAKE_TAGS.length); // every TAG_INFO tag is in the fixture
  assert.equal(FULL_OBJ.mistakes.length, MISTAKE_TAGS.length + 1);
  assert.deepEqual(p.mistakes, wantMistakes);
  assert.equal(v2.value.meta.upgradeDropped.unknownTag, 1);
  assert.equal(v2.value.meta.upgradeDropped.invalid, 0);
  assert.equal(r.dropped.unknownTag, 1);
  assert.ok(!('learned' in p));
  assert.equal(v2.value.meta.upgradedFromV1, true);
  assert.equal(v2.value.meta.v1Hash, hashString(FULL));
  assert.equal(v2.value.meta.upgradeNoteShown, false);
  assert.equal(store.readV1Copy(), FULL);
  assert.equal(store.read('v2.settings').status, 'ok');
});

await test('upgrade: v2 is written last (settings and v1copy come before it)', () => {
  const { fake, store } = setup({ v1: FULL, why: '1' });
  runUpgrade(store, { now: () => NOW });
  const sets = fake.ops.filter((o) => o.op === 'set').map((o) => o.key.slice(store.ns.length));
  assert.deepEqual(sets, ['v2.v1copy', 'v2.settings', 'v2']);
});

await test('upgrade: no data at all gives a fresh v2 and no note', () => {
  const { fake, store } = setup();
  const r = runUpgrade(store, { now: () => NOW });
  assert.equal(r.status, 'done');
  assert.equal(r.kind, 'fresh');
  const v2 = store.read('v2').value;
  assert.equal(v2.meta.upgradedFromV1, false);
  assert.equal(v2.meta.v1Hash, null);
  assert.equal(v2.meta.upgradeNoteShown, true);
  assert.equal(store.readV1Copy(), null);
  assert.equal(fake.getItem(V1_KEY), null);
  assert.equal(fake.getItem(WHY_KEY), null);
  assert.equal(v2.progress.puzzles.length, 0);
  assert.equal(fake.clearCalled, false);
});

await test('upgrade: keys missing from v1 get defaults, kept keys are kept', () => {
  const raw = fixture('v1-keys-missing.json');
  const { fake, store } = setup({ v1: raw, why: '1' });
  const r = runUpgrade(store, { now: () => NOW });
  assert.equal(r.status, 'done');
  const v2 = store.read('v2').value;
  assert.deepEqual(norm(v2.progress.stats), { reviews: 3, correct: 2 });
  assert.deepEqual(norm(v2.progress.tips), { n: 0 });
  assert.deepEqual(v2.progress.puzzles, []);
  assert.deepEqual(v2.progress.mistakes, []);
  assert.equal(v2.meta.upgradeDropped.invalid, 0);
  assertV1Untouched(fake, store, raw, '1');
});

await test('upgrade: empty object v1 and wrong-typed keys do not break it', () => {
  const raw = '{"puzzles":"x","srs":[1],"mistakes":{"a":1},"tips":5,"stats":null}';
  const { fake, store } = setup({ v1: raw });
  const r = runUpgrade(store, { now: () => NOW });
  assert.equal(r.status, 'done');
  assert.equal(r.dropped.invalid, 5);
  assertV1Untouched(fake, store, raw, null);
});

await test('upgrade: invalid JSON gives a fresh v2 with a note; v1 and its copy are kept', () => {
  const raw = fixture('v1-invalid.json');
  const { fake, store } = setup({ v1: raw, why: '1' });
  const r = runUpgrade(store, { now: () => NOW });
  assert.equal(r.status, 'done');
  assert.equal(r.kind, 'unreadable');
  const v2 = store.read('v2').value;
  assert.equal(v2.meta.v1Status, 'unreadable');
  assert.equal(v2.meta.upgradedFromV1, false);
  assert.equal(v2.meta.upgradeNoteShown, false);
  assert.equal(store.readV1Copy(), raw);
  assertV1Untouched(fake, store, raw, '1');
});

await test('upgrade: v1 that is JSON but not an object (a list, a number) counts as unreadable', () => {
  for (const raw of ['[1,2]', '5', 'null', '"x"']) {
    const { fake, store } = setup({ v1: raw });
    assert.equal(runUpgrade(store, { now: () => NOW }).kind, 'unreadable', raw);
    assertV1Untouched(fake, store, raw, null);
  }
});

await test('upgrade: tampered v1 rows are dropped and counted, never carried', () => {
  const good = FULL_OBJ.puzzles[0];
  const v1 = {
    puzzles: [good, { ...good, id: 'dup', fen: '<script>' }, { ...good, id: good.id }, { ...good, id: 'x1', idea: 'a'.repeat(900) }, 'str', null],
    mistakes: [{ t: 'hang', c: 'Made Up', g: 'a', p: 1, at: 1770000000000 }, { t: '__proto__', c: 'x', g: 'a', p: 1, at: 1 }],
    srs: { 'ppz:ok1': { box: 99, due: 1, last: 1, seen: 1, correct: 1 }, 'ppz:__proto__': { box: 1, due: 1770000000000, last: 1, seen: 1, correct: 1 } },
  };
  const raw = JSON.stringify(v1);
  const { store } = setup({ v1: raw });
  const r = runUpgrade(store, { now: () => NOW });
  assert.equal(r.status, 'done');
  const p = store.read('v2').value.progress;
  assert.equal(p.puzzles.length, 1);
  assert.equal(p.mistakes.length, 0);
  assert.equal(r.dropped.unknownTag, 1);
  assert.ok(r.dropped.invalid >= 6);
  assert.equal(Object.keys(p.srs).length, 1); // the one with a valid shape and id
  assert.equal(({}).polluted, undefined);
});

await test('upgrade: large v1 (500 mistakes, 200 puzzles) carries whole and stays under the size cap', async () => {
  const raw = fixture('v1-large.json');
  const L = JSON.parse(raw);
  assert.equal(L.mistakes.length, 500);
  assert.equal(L.puzzles.length, 200);
  const { fake, store } = setup({ v1: raw, why: '0' });
  const r = runUpgrade(store, { now: () => NOW });
  assert.equal(r.status, 'done');
  assert.deepEqual(r.dropped, { unknownTag: 0, invalid: 0, overCap: 0 });
  const v2 = store.read('v2').value;
  assert.equal(v2.progress.puzzles.length, 200);
  assert.equal(v2.progress.mistakes.length, 500);
  assert.equal(Object.keys(v2.progress.srs).length, 200);
  const used = store.usedBytes();
  console.log(`     large fixture stored: ${used} bytes of ${SIZE_CAP} (${((used / SIZE_CAP) * 100).toFixed(1)}%), v1 itself ${raw.length} bytes`);
  assert.ok(used < SIZE_CAP, 'large fixture is over the size cap');
  assertV1Untouched(fake, store, raw, '0');
  const old = await oldStoreRead(fake, 'large');
  assert.deepEqual(old, L);
});

await test('upgrade: run twice, the second run changes nothing and writes nothing', () => {
  const { fake, store } = setup({ v1: FULL, why: '1' });
  runUpgrade(store, { now: () => NOW });
  const before = fake.snapshot();
  fake.resetOps();
  const again = runUpgrade(store, { now: () => NOW + 5000 });
  assert.equal(again.status, 'already');
  assert.deepEqual(fake.ops, []);
  assert.deepEqual([...fake.snapshot()], [...before]);
  assertV1Untouched(fake, store, FULL, '1');
});

await test('upgrade: storage full on save raises the event, leaves v1 alone, and a retry finishes', () => {
  const { fake, store, events } = setup({ v1: FULL, why: '1' });
  let used = 0;
  for (const [k, v] of fake.map) used += k.length + v.length;
  fake.quota = used + 100; // not enough for the copy
  const r = runUpgrade(store, { now: () => NOW });
  assert.equal(r.status, 'failed');
  assert.equal(r.reason, 'full');
  assert.ok(events.some((e) => e.type === 'saveFailed' && e.reason === 'full'));
  assert.equal(store.exists('v2'), false);
  assertV1Untouched(fake, store, FULL, '1');
  fake.quota = Infinity;
  fake.resetOps();
  const r2 = runUpgrade(store, { now: () => NOW });
  assert.equal(r2.status, 'done');
  assertV1Untouched(fake, store, FULL, '1');
});

await test('upgrade: a write failing halfway (v2 itself) leaves no v2, v1 alone, run-again safe', () => {
  const { fake, store, events } = setup({ v1: FULL, why: '1' });
  fake.failWrite = (k) => k.endsWith(':v2');
  const r = runUpgrade(store, { now: () => NOW });
  assert.equal(r.status, 'failed');
  assert.equal(r.step, 'v2');
  assert.ok(events.length >= 1);
  assert.equal(store.exists('v2'), false);
  assert.equal(store.exists('v2.settings'), true);
  assertV1Untouched(fake, store, FULL, '1');
  fake.failWrite = null;
  assert.equal(runUpgrade(store, { now: () => NOW }).status, 'done');
  assert.equal(store.read('v2').status, 'ok');
});

await test('upgrade: settings already saved are kept on a retry', () => {
  const { fake, store } = setup({ v1: FULL });
  fake.failWrite = (k) => k.endsWith(':v2');
  runUpgrade(store, { now: () => NOW });
  fake.failWrite = null;
  store.write('v2.settings', { ...defaultSettings(), theme: 'dark' });
  runUpgrade(store, { now: () => NOW });
  assert.equal(store.read('v2.settings').value.theme, 'dark');
});

await test('upgrade: blocked storage reports blocked and writes nothing', () => {
  const { fake, store } = setup({ v1: FULL, blocked: true });
  assert.equal(runUpgrade(store, { now: () => NOW }).status, 'blocked');
  assert.equal(fake.ops.length, 0);
});

await test('upgrade: the note is marked shown once', () => {
  const { store } = setup({ v1: FULL });
  runUpgrade(store, { now: () => NOW });
  assert.deepEqual(markUpgradeNoteShown(store), { ok: true, changed: true });
  assert.equal(store.read('v2').value.meta.upgradeNoteShown, true);
  assert.deepEqual(markUpgradeNoteShown(store), { ok: true, changed: false });
});

await test('old code: today\'s store.js read() on the same storage returns the original v1', async () => {
  const { fake, store } = setup({ v1: FULL, why: '1' });
  runUpgrade(store, { now: () => NOW });
  fake.resetOps();
  const old = await oldStoreRead(fake, 'full');
  assert.deepEqual(old, FULL_OBJ);
  assert.deepEqual(fake.ops, []);
  assert.equal(fake.getItem(V1_KEY), FULL);
});

// ---------- never clear, never touch other keys ----------
await test('erase and start fresh: only the namespace is touched; foreign key, other namespace and v1 survive', () => {
  const { fake, store } = setup({ v1: FULL, why: '1' });
  runUpgrade(store, { now: () => NOW });
  store.write('v2.game', makeGame());
  store.write('v2.task', { kind: 'lesson', ref: 'mate-back-rank', step: 1, startedAt: NOW - 1000, updatedAt: NOW - 500 });
  fake.plant(store.ns + 'v2.beforeRestore', JSON.stringify({ at: NOW - 1000, data: {} }));
  fake.plant(store.ns + 'v2.corrupt', '{"keep":"me"}');
  fake.resetOps();
  const gone = store.startFresh();
  assert.ok(gone.length >= 3);
  for (const n of PROTECTED_KEYS) {
    if (n === 'v2.corrupt' || n === 'v2.beforeRestore' || n === 'v2.v1copy') assert.notEqual(fake.getItem(store.ns + n), null, n + ' was removed');
  }
  assert.equal(fake.getItem(store.ns + 'v2'), null);
  assertV1Untouched(fake, store, FULL, '1');
  store.eraseAll();
  for (const n of KEYS) assert.equal(fake.getItem(store.ns + n), null);
  assertV1Untouched(fake, store, FULL, '1');
});

// ---------- tampered v2 ----------
function goodV2Text(mut) {
  const { store } = setup({ v1: FULL });
  runUpgrade(store, { now: () => NOW });
  const v = store.read('v2').value;
  return JSON.stringify(mut ? mut(norm(v)) : v);
}
function tampered(text, extra = {}) {
  const t = setup({ v1: FULL, why: '1', ...extra });
  t.fake.plant(t.store.ns + 'v2', text);
  t.fake.resetOps();
  return t;
}

const TAMPER = {
  'unknown top-level key': () => goodV2Text((v) => ({ ...v, extra: 1 })),
  'unknown nested key': () => goodV2Text((v) => { v.progress.stats.evil = 1; return v; }),
  '__proto__ key at the top': () => goodV2Text().replace('{"meta"', '{"__proto__":{"polluted":"yes"},"meta"'),
  '__proto__ key in a map': () => goodV2Text().replace('"srs":{', '"srs":{"__proto__":{"box":1},'),
  'constructor key': () => goodV2Text().replace('"progress":{', '"progress":{"constructor":{"x":1},'),
  'prototype key': () => goodV2Text().replace('"progress":{', '"progress":{"prototype":1,'),
  'over-cap array': () => goodV2Text((v) => { v.progress.mistakes = Array.from({ length: CAPS.mistakes + 1 }, () => FULL_OBJ.mistakes[0]); return v; }),
  'over-cap puzzles': () => goodV2Text((v) => { v.progress.puzzles = Array.from({ length: CAPS.puzzles + 1 }, (_, i) => ({ ...FULL_OBJ.puzzles[0], id: 'p' + i })); return v; }),
  '1e999': () => goodV2Text().replace('"n":7', '"n":1e999'),
  'negative count': () => goodV2Text().replace('"reviews":12', '"reviews":-1'),
  'non-whole count': () => goodV2Text().replace('"reviews":12', '"reviews":1.5'),
  'string over its cap': () => goodV2Text((v) => { v.progress.puzzles[0].idea = 'a'.repeat(801); return v; }),
  'bad id in a map': () => goodV2Text((v) => { v.progress.srs['BAD ID'] = { box: 1, due: NOW, last: 1, seen: 1, correct: 1 }; return v; }),
  'unknown mistake tag': () => goodV2Text((v) => { v.progress.mistakes[0].t = 'nope'; return v; }),
  'rating 99': () => goodV2Text((v) => { v.progress.rating = { value: 99, games: 1, history: [] }; return v; }),
  'date before the window': () => goodV2Text((v) => { v.progress.mistakes[0].at = 5; return v; }),
  'very large key count': () => goodV2Text((v) => { for (let i = 0; i < 3000; i++) v.progress.srs['ppz:k' + i] = { box: 1, due: NOW, last: 1, seen: 1, correct: 1 }; return v; }),
  'very deep nesting': () => goodV2Text().replace('"n":7', '"n":' + '['.repeat(50000) + ']'.repeat(50000)),
  'deep nesting as the whole value': () => '['.repeat(200000) + ']'.repeat(200000),
  'not JSON': () => '{"meta":',
  'a list': () => '[]',
  'null': () => 'null',
};
for (const [name, make] of Object.entries(TAMPER)) {
  await test(`tampered v2: ${name} is refused, kept in v2.corrupt, nothing else touched`, () => {
    const text = make();
    const { fake, store } = tampered(text);
    const r = store.read('v2');
    assert.equal(r.status, 'corrupt', JSON.stringify(r));
    assert.equal(fake.getItem(store.ns + 'v2'), text, 'the bad value was changed or removed');
    const slot = store.readCorrupt();
    assert.equal(slot.status, 'ok');
    assert.equal(slot.value.from, 'v2');
    assert.equal(slot.value.rule, r.rule);
    if (/__proto__|constructor|prototype/.test(name)) assert.equal(r.rule, 'bannedKey', 'refused for the wrong rule');
    assert.equal(({}).polluted, undefined);
    assert.equal(Object.prototype.polluted, undefined);
    assertV1Untouched(fake, store, FULL, '1');
  });
}

await test('v2.corrupt: never overwritten while it holds something', () => {
  const { fake, store } = tampered('{"meta":');
  assert.equal(store.read('v2').status, 'corrupt');
  const first = fake.getItem(store.ns + 'v2.corrupt');
  assert.ok(first);
  fake.plant(store.ns + 'v2', '[]');
  assert.equal(store.read('v2').status, 'corrupt');
  assert.equal(fake.getItem(store.ns + 'v2.corrupt'), first);
  // Even a slot that holds garbage is "something".
  fake.plant(store.ns + 'v2.corrupt', 'not json at all');
  fake.plant(store.ns + 'v2', 'null');
  store.read('v2');
  assert.equal(fake.getItem(store.ns + 'v2.corrupt'), 'not json at all');
  assert.equal(store.readCorrupt().status, 'holds');
});

await test('v2.corrupt: a value over its cap is truncated to the cap', () => {
  const big = '{"meta":"' + 'x'.repeat(400000) + '"}';
  const { fake, store } = tampered(big);
  assert.equal(store.read('v2').status, 'corrupt');
  const slot = fake.getItem(store.ns + 'v2.corrupt');
  assert.ok(new TextEncoder().encode(slot).length <= CORRUPT_CAP, 'slot over its cap');
  const env = JSON.parse(slot);
  assert.equal(env.truncated, true);
  assert.ok(env.raw.length > 1000 && env.raw.length < big.length);
});

await test('v2.corrupt: a value over the size cap is refused without parsing and kept truncated', () => {
  const huge = '"' + 'y'.repeat(SIZE_CAP + 10) + '"';
  const { fake, store } = tampered(huge);
  const r = store.read('v2');
  assert.deepEqual([r.status, r.rule], ['corrupt', 'tooBig']);
  assert.ok(fake.getItem(store.ns + 'v2.corrupt').length < 400000);
});

await test('a v2 from a newer format says "newer", not "gone", and keeps nothing in v2.corrupt', () => {
  const text = goodV2Text((v) => { v.meta.format = 3; v.futureField = 1; return v; });
  const { fake, store } = tampered(text);
  assert.equal(store.read('v2').status, 'newer');
  assert.equal(fake.getItem(store.ns + 'v2.corrupt'), null);
  assert.equal(fake.getItem(store.ns + 'v2'), text);
});

await test('reads: a good v2 and settings read back; a missing key says missing; blocked says blocked', () => {
  const { store, fake } = setup({ v1: FULL });
  assert.equal(store.read('v2').status, 'missing');
  runUpgrade(store, { now: () => NOW });
  assert.equal(store.read('v2').status, 'ok');
  fake.plant(store.ns + 'v2.settings', '{"theme":"dark"}');
  const s = store.read('v2.settings').value;
  assert.deepEqual([s.theme, s.textSize, s.gradesOn], ['dark', 'normal', true]);
  fake.blocked = true;
  assert.equal(store.read('v2').status, 'blocked');
});

await test('writes: a bad value is refused with an event; a value over the size cap is refused', () => {
  const { store, fake, events } = setup({ v1: FULL });
  const bad = store.write('v2.settings', { theme: 'neon' });
  assert.equal(bad.ok, false);
  assert.equal(bad.reason, 'invalid');
  assert.equal(events.at(-1).reason, 'invalid');
  assert.equal(fake.getItem(store.ns + 'v2.settings'), null);
  fake.plant(store.ns + 'v2.v1copy', 'z'.repeat(SIZE_CAP - 50));
  const r = store.write('v2.settings', defaultSettings());
  assert.deepEqual([r.ok, r.reason], [false, 'cap']);
  assert.equal(events.at(-1).reason, 'cap');
  assert.equal(fake.getItem(store.ns + 'v2.settings'), null);
  assert.throws(() => store.write('v1', {}), TypeError);
  assert.throws(() => store.remove('chessTrainer.v1'), TypeError);
});

await test('writes: quota full on an ordinary save raises the failure event', () => {
  const { store, events } = setup({ v1: FULL, quota: 1000 });
  const r = store.write('v2.settings', defaultSettings());
  assert.deepEqual([r.ok, r.reason], [false, 'full']);
  assert.deepEqual(events.at(-1), { type: 'saveFailed', key: 'v2.settings', reason: 'full' });
});

await test('beforeRestore: a good copy passes, a copy holding a bad inner value is refused', () => {
  const s = JSON.stringify(defaultSettings());
  assert.equal(validateKey('v2.beforeRestore', { at: NOW, data: { 'v2.settings': s } }, { now: NOW }).ok, true);
  assert.equal(validateKey('v2.beforeRestore', { at: NOW, data: { 'v2.settings': '{"theme":"x"}' } }, { now: NOW }).ok, false);
  assert.equal(validateKey('v2.beforeRestore', { at: NOW, data: { 'v2.corrupt': s } }, { now: NOW }).ok, false);
});

// ---------- schema ----------
await test('schema: the Restore id pattern and bot, lesson and review ids', () => {
  assert.equal(RESTORE_ID.source, '^[a-z]{2,8}:[A-Za-z0-9_-]{1,64}$');
  for (const ok of ['ppz:g1abc', 'lp:mate-back-rank-p1', 'lt:mate-back-rank-t07']) assert.ok(RESTORE_ID.test(ok), ok);
  for (const bad of ['PPZ:x', 'p:x', 'abcdefghi:x', 'ppz:', 'ppz:a b', 'ppz:' + 'a'.repeat(65), 'ppz:x\n']) assert.ok(!RESTORE_ID.test(bad), bad);
  const okSrs = { box: 1, due: NOW, last: 1, seen: 1, correct: 1 };
  const prog = (srs) => ({ ...emptyProgress(), srs });
  const wrap = (p) => ({ meta: { format: 2, createdAt: NOW - 5, upgradedFromV1: false, upgradeNoteShown: true, v1Hash: null }, progress: p });
  assert.equal(validateKey('v2', wrap(prog({ 'lp:x-p1': okSrs, 'ppz:a': okSrs })), { now: NOW }).ok, true);
  assert.equal(validateKey('v2', wrap(prog({ 'zzz:x': okSrs })), { now: NOW }).ok, false); // prefix not allowed
  assert.equal(validateKey('v2', wrap(prog({ 'ppz:__proto__': okSrs })), { now: NOW }).ok, true); // a valid id, safe in a no-prototype map
});

await test('schema: tags and categories match the coach (TAG_INFO)', () => {
  assert.deepEqual([...MISTAKE_TAGS].sort(), Object.keys(TAG_INFO).sort());
  assert.deepEqual([...MISTAKE_CATEGORIES].sort(), [...new Set(Object.values(TAG_INFO).map((v) => v.category))].sort());
});

await test('core files have no page access and never call clear()', () => {
  for (const f of ['storage.js', 'schema.js', 'upgrade.js']) {
    const src = readFileSync(new URL('../site/js/core/' + f, import.meta.url), 'utf8')
      .split('\n').filter((l) => !/^\s*(\/\/|\*)/.test(l)).join('\n');
    assert.ok(!/\b(window|document|localStorage|sessionStorage|navigator|location)\b/.test(src), f + ' touches the page');
    assert.ok(!/\.clear\s*\(/.test(src), f + ' calls clear()');
    assert.ok(!/(setItem|removeItem)\s*\(\s*(V1_KEY|WHY_KEY)/.test(src), f + ' writes a v1 key');
  }
});

function makeGame() {
  return {
    id: 'game1', mode: 'play', botId: 'b0400', botRating: 400, side: 'w', seed: 42, startFen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    moves: ['e2e4'], grades: ['book'], events: [{ ply: 1, type: 'move' }], replyMs: [800], rated: true, placement: true, openingId: null,
    practiceState: null, pending: 'bot', capped: [], startedAt: NOW - 2000, updatedAt: NOW - 1000,
  };
}
await test('schema: a game record in progress writes and reads back; a bad bot id is refused', () => {
  const { store } = setup();
  assert.equal(store.write('v2.game', makeGame()).ok, true);
  assert.deepEqual(norm(store.read('v2.game').value), makeGame());
  assert.equal(store.write('v2.game', { ...makeGame(), botId: 'b0150' }).ok, false);
  assert.equal(store.write('v2.game', { ...makeGame(), grades: ['great'] }).ok, false);
});

console.log(`\n${passed} passed, ${failed.length} failed`);
if (failed.length) {
  console.log('Failed: ' + failed.join('; '));
  process.exit(1);
}
