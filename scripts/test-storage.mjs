// Tests storage v2 and the v1 upgrade (T07; PLAN 2.4) on made-up data in an
// in-memory storage. Run with `npm test`. Exits non-zero on any failure.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FakeStorage } from './lib/fake-storage.mjs';
import { createStorage, namespaceFor, V1_KEY, WHY_KEY, SIZE_CAP, CORRUPT_CAP, MAX_FORMAT } from '../site/js/core/storage.js';
import { runUpgrade, markUpgradeNoteShown, newDropped } from '../site/js/core/upgrade.js';
import {
  MISTAKE_TAGS, TAG_CATEGORY, categoryOf, LESSON_ID_MAX, GRADE_CODES, RESTORE_ID, hashString, validateKey, emptyProgress, defaultSettings, CAPS, KEYS,
} from '../site/js/core/schema.js';
import { TAG_INFO } from '../site/js/coach/why.js';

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
await test('namespace: live path, localhost root, the preview on another host (same path), odd paths', () => {
  assert.equal(namespaceFor('/chess-trainer/'), 'chessTrainer:chess-trainer:');
  assert.equal(namespaceFor('/chess-trainer/index.html'), 'chessTrainer:chess-trainer:');
  assert.equal(namespaceFor('/chess-trainer'), 'chessTrainer:chess-trainer:');
  assert.equal(namespaceFor('/'), 'chessTrainer:local:');
  assert.equal(namespaceFor('/index.html'), 'chessTrainer:local:');
  // The preview copy is served at /chess-trainer/ on another host: the same path gives the same
  // namespace, because only the path is used (the browser keeps each host's storage apart).
  assert.equal(namespaceFor('/chess-trainer/'), 'chessTrainer:chess-trainer:');
  assert.equal(namespaceFor.length, 1); // one argument: no host goes in
  assert.equal(namespaceFor('/some-other-folder/'), 'chessTrainer:some-other-folder:');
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
  assert.equal(Object.keys(wantSrs).length, 4);
  assert.equal(Object.keys(FULL_OBJ.srs).filter((k) => k.startsWith('spz:')).length, 6);
  assert.deepEqual(p.srs, wantSrs);
  assert.ok(!Object.keys(p.srs).some((k) => k.startsWith('concept:') || k.startsWith('spz:')));
  const wantMistakes = FULL_OBJ.mistakes.filter((m) => MISTAKE_TAGS.includes(m.t)).map(({ t, g, p, at }) => ({ t, g, p, at }));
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
  assert.equal(store.readV1Copy().value, FULL);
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
  assert.equal(store.readV1Copy().status, 'missing');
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
  assert.equal(store.readV1Copy().value, raw);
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
    srs: {
      'ppz:ok1': { box: 99, due: 1, last: 1, seen: 1, correct: 1 },
      'ppz:__proto__': { box: 1, due: 1770000000000, last: 1, seen: 1, correct: 1 },
      ['ppz:' + good.id]: { box: 1, due: 1770000000000, last: 1, seen: 1, correct: 1 },
    },
  };
  const raw = JSON.stringify(v1);
  const { store } = setup({ v1: raw });
  const r = runUpgrade(store, { now: () => NOW });
  assert.equal(r.status, 'done');
  const p = store.read('v2').value.progress;
  assert.equal(p.puzzles.length, 1);
  assert.equal(p.mistakes.length, 1); // the odd category is ignored: it is looked up from the tag
  assert.deepEqual(Object.keys(p.mistakes[0]).sort(), ['at', 'g', 'p', 't']);
  assert.equal(r.dropped.unknownTag, 1);
  assert.equal(r.dropped.invalid, 6);
  assert.equal(r.dropped.orphanSrs, 1); // a valid review entry whose puzzle was not carried
  assert.deepEqual(Object.keys(p.srs), ['ppz:' + good.id]);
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
  assert.deepEqual(r.dropped, newDropped());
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
  for (const n of ['v2.corrupt', 'v2.beforeRestore', 'v2.v1copy']) assert.notEqual(fake.getItem(store.ns + n), null, n + ' was removed');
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
  'over-cap array': () => goodV2Text((v) => { v.progress.mistakes = Array.from({ length: CAPS.mistakes + 1 }, () => ({ t: 'hang', g: 'g1', p: 3, at: NOW - 1000 })); return v; }),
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
  assert.ok(slot.length * 2 <= CORRUPT_CAP, 'slot over its cap');
  const env = JSON.parse(slot);
  assert.equal(env.truncated, true);
  assert.ok(env.raw.length > 1000 && env.raw.length < big.length);
});

await test('v2.corrupt: a value over the size cap is refused without parsing and kept truncated', () => {
  const huge = '"' + 'y'.repeat(SIZE_CAP + 10) + '"';
  const { fake, store } = tampered(huge);
  const r = store.read('v2');
  assert.deepEqual([r.status, r.rule], ['corrupt', 'tooBig']);
  assert.ok(fake.getItem(store.ns + 'v2.corrupt').length * 2 <= CORRUPT_CAP);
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
  fake.plant(store.ns + 'v2.games', 'z'.repeat(SIZE_CAP / 2 - 20));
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

await test('beforeRestore: one object holding parsed values; bad inner values and other keys are refused', () => {
  const ok = (data) => validateKey('v2.beforeRestore', { at: NOW, data }, { now: NOW }).ok;
  const fin = [finishedGame(1)];
  assert.equal(ok({ 'v2.settings': defaultSettings() }), true);
  assert.equal(ok({ 'v2.games': fin, 'v2.settings': defaultSettings(), 'v2.game': makeGame() }), true);
  assert.equal(ok({}), true);
  assert.equal(ok({ 'v2.settings': '{"theme":"light"}' }), false); // JSON text inside JSON is not a shape
  assert.equal(ok({ 'v2.settings': { theme: 'x' } }), false);
  assert.equal(ok({ 'v2.corrupt': {} }), false);
  assert.equal(ok({ 'v2.v1copy': 'x' }), false);
  assert.equal(ok({ 'v2.games': [{ ...fin[0], grades: 'B' }] }), false); // grades length checked inside the copy too
  assert.equal(ok({ __proto__: null, 'v2.settings': defaultSettings() }), true);
});
await test('beforeRestore: written once as one object, the copy includes the games, and it reads back equal', () => {
  const { store, fake } = setup();
  const games = [finishedGame(1), finishedGame(2)];
  assert.equal(store.write('v2.games', games).ok, true);
  assert.equal(store.write('v2.settings', defaultSettings()).ok, true);
  const data = { 'v2.games': store.read('v2.games').value, 'v2.settings': store.read('v2.settings').value };
  assert.equal(store.write('v2.beforeRestore', { at: NOW - 5, data }).ok, true);
  const raw = fake.getItem(store.ns + 'v2.beforeRestore');
  assert.ok(!raw.includes('\\"'), 'JSON text inside JSON');
  assert.ok(!raw.includes('"{'), 'a serialized value inside a string');
  const back = store.read('v2.beforeRestore').value;
  assert.deepEqual(norm(back.data['v2.games']), norm(games));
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
  for (const [tag, info] of Object.entries(TAG_INFO)) assert.equal(categoryOf(tag), info.category, tag);
  assert.deepEqual(Object.keys(TAG_CATEGORY).sort(), Object.keys(TAG_INFO).sort());
  assert.equal(categoryOf('nope'), null);
  assert.equal(categoryOf('__proto__'), null);
  assert.equal(categoryOf('constructor'), null);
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
function finishedGame(i, plies = 80) {
  const files = 'abcdefgh';
  const moves = [];
  let grades = '';
  const replyMs = [];
  const codes = 'KBEGIMX';
  for (let ply = 0; ply < plies; ply++) {
    moves.push(files[(ply * 3 + i) % 8] + (1 + (ply % 7)) + files[(ply * 5 + i + 1) % 8] + (2 + (ply % 6)));
    const mine = ply % 2 === 0;
    grades += mine ? codes[(ply / 2) % codes.length] : '.';
    if (!mine) replyMs.push(900 + ((ply * 37) % 3000));
  }
  return {
    id: 'g' + (1770000000000 + i * 99999).toString(36) + i, mode: 'play', botId: 'b0' + (4 + (i % 5)) + '00', botRating: 400 + (i % 5) * 100, side: 'w', seed: 100000 + i,
    startFen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', moves, grades, replyMs, capped: [12, 40], result: 1, rated: true, placement: false,
    openingId: 'italian-game', startedAt: 1770000000000 + i * 1000, endedAt: 1770000500000 + i * 1000,
  };
}
await test('compact finished games: written and read back, grades are one character per ply from the code table', () => {
  const { store } = setup();
  assert.deepEqual(GRADE_CODES, { B: 'best', E: 'excellent', G: 'good', I: 'inaccuracy', M: 'mistake', X: 'blunder', K: 'book', N: 'notGraded', '.': null });
  const g = finishedGame(3);
  assert.equal(g.grades.length, g.moves.length);
  assert.equal(store.write('v2.games', [g]).ok, true);
  assert.deepEqual(norm(store.read('v2.games').value), [g]);
  for (const key of ['id', 'mode', 'botId', 'botRating', 'side', 'seed', 'startFen', 'moves', 'grades', 'replyMs', 'capped', 'result', 'rated', 'placement', 'openingId', 'startedAt', 'endedAt']) assert.ok(key in g, key);
});
await test('compact finished games: no events array, wrong grade codes or lengths, and over 100 games are refused', () => {
  const { store } = setup();
  const g = finishedGame(4);
  const bad = {
    'an events array': { ...g, events: [{ ply: 1, type: 'move' }] },
    'a grade list instead of a string': { ...g, grades: g.moves.map(() => 'best') },
    'an unknown grade code': { ...g, grades: 'Z'.repeat(g.moves.length) },
    'a lower-case code': { ...g, grades: 'b'.repeat(g.moves.length) },
    'too few grades': { ...g, grades: g.grades.slice(1) },
    'too many grades': { ...g, grades: g.grades + 'B' },
    'a pending field': { ...g, pending: 'me' },
  };
  for (const [name, game] of Object.entries(bad)) {
    const r = store.write('v2.games', [game]);
    assert.equal(r.ok, false, name);
  }
  assert.equal(store.write('v2.games', Array.from({ length: CAPS.games + 1 }, (_, i) => finishedGame(i))).ok, false);
  assert.equal(store.write('v2.games', Array.from({ length: CAPS.games }, (_, i) => finishedGame(i))).ok, true);
});
await test('the game in progress keeps its events and grade list (shape unchanged)', () => {
  const { store } = setup();
  const g = makeGame();
  assert.ok(Array.isArray(g.events) && Array.isArray(g.grades));
  assert.equal(store.write('v2.game', g).ok, true);
  assert.equal(store.write('v2.game', { ...g, events: undefined }).ok, false);
});

await test('schema: a game record in progress writes and reads back; a bad bot id is refused', () => {
  const { store } = setup();
  assert.equal(store.write('v2.game', makeGame()).ok, true);
  assert.deepEqual(norm(store.read('v2.game').value), makeGame());
  assert.equal(store.write('v2.game', { ...makeGame(), botId: 'b0150' }).ok, false);
  assert.equal(store.write('v2.game', { ...makeGame(), grades: ['great'] }).ok, false);
});

// ---------- follow-up: newer-format guard ----------
function newerSetup(format) {
  const text = goodV2Text((v) => { v.meta.format = format; v.futureField = { a: 1 }; return v; });
  const t = setup({ v1: FULL, why: '1' });
  t.fake.plant(t.store.ns + 'v2', text);
  t.fake.plant(t.store.ns + 'v2.settings', 'not even json'); // a future key we cannot read
  t.fake.plant(t.store.ns + 'v2.games', '{"future":true}');
  t.fake.resetOps();
  return { ...t, text };
}
await test('newer format: every read of every key says newer, nothing goes to v2.corrupt', () => {
  const { fake, store } = newerSetup(3);
  for (const n of ['v2', 'v2.settings', 'v2.games', 'v2.game', 'v2.task', 'v2.beforeRestore']) assert.equal(store.read(n).status, 'newer', n);
  assert.equal(store.readCorrupt().status, 'newer');
  assert.equal(store.readV1Copy().status, 'newer');
  assert.equal(fake.getItem(store.ns + 'v2.corrupt'), null);
  assert.deepEqual(fake.ops, []);
});
await test('newer format: every write, remove and erase is refused with its own event, and nothing changes', () => {
  const { fake, store, events, text } = newerSetup(3);
  const before = fake.snapshot();
  const results = [
    store.write('v2.settings', defaultSettings()),
    store.write('v2.game', makeGame()),
    store.write('v2', JSON.parse(text.replace('"format":3', '"format":2').replace(',"futureField":{"a":1}', ''))),
    store.saveV1Copy('{}'),
    store.remove('v2.settings'),
    store.startFresh(),
    store.eraseAll(),
  ];
  for (const r of results) assert.deepEqual([r.ok, r.reason], [false, 'newer']);
  assert.equal(events.length, results.length);
  assert.ok(events.every((e) => e.type === 'saveFailed' && e.reason === 'newer'));
  assert.deepEqual(fake.ops, []);
  assert.deepEqual([...fake.snapshot()], [...before]);
  assertV1Untouched(fake, store, FULL, '1');
});
await test('newer format: the upgrade does not run over newer data', () => {
  const { fake, store } = newerSetup(7);
  assert.equal(runUpgrade(store, { now: () => NOW }).status, 'already');
  assert.deepEqual(fake.ops, []);
});
await test('format outside a whole number from 1 to 1000 is invalid, not newer (1e999, 1001, 2.5, 0, a string)', () => {
  assert.equal(MAX_FORMAT, 1000);
  const texts = [
    goodV2Text().replace('"format":2', '"format":1e999'),
    goodV2Text((v) => { v.meta.format = MAX_FORMAT + 1; return v; }),
    goodV2Text((v) => { v.meta.format = 2.5; return v; }),
    goodV2Text((v) => { v.meta.format = 0; return v; }),
    goodV2Text((v) => { v.meta.format = '3'; return v; }),
    goodV2Text((v) => { v.meta.format = -3; return v; }),
  ];
  for (const text of texts) {
    const { fake, store } = tampered(text);
    const r = store.read('v2');
    assert.equal(r.status, 'corrupt', text.slice(0, 40));
    assert.notEqual(fake.getItem(store.ns + 'v2.corrupt'), null);
    assert.equal(store.write('v2.settings', defaultSettings()).ok, true); // not treated as newer
  }
  assert.equal(newerSetup(MAX_FORMAT).store.read('v2').status, 'newer'); // 1000 is the top of the range
});

// ---------- follow-up: older v1 shapes ----------
await test('older v1 shape: a puzzle with a dash in the prompt carries unchanged (stored text is his data)', () => {
  const dash = '—';
  const old = FULL_OBJ.puzzles.find((q) => q.id === 'goldq1abc3');
  assert.ok(old);
  assert.equal(old.prompt, 'White to move ' + dash + ' find the best move.');
  assert.equal(old.idea, 'From your game: you played Nf3?. Stronger was d4.');
  const { store } = setup({ v1: FULL });
  runUpgrade(store, { now: () => NOW });
  const got = store.read('v2').value.progress.puzzles.find((q) => q.id === 'goldq1abc3');
  assert.deepEqual(norm(got), old);
  // The same text written by the real browser (a raw dash in the stored string) also carries.
  const raw = JSON.stringify({ puzzles: [old] });
  assert.ok(raw.includes(dash));
  const t2 = setup({ v1: raw });
  assert.equal(runUpgrade(t2.store, { now: () => NOW }).dropped.invalid, 0);
  assert.equal(t2.store.read('v2').value.progress.puzzles[0].prompt, old.prompt);
  // And a normal save of such a row is accepted and read back.
  assert.equal(t2.store.write('v2', t2.store.read('v2').value).ok, true);
});
await test('mistake category: looked up from the tag, a wrong or missing stored one is ignored, unknown tag dropped', () => {
  const rows = [
    { t: 'fork', c: 'Something else', g: 'a1', p: 4, at: 1770000000000 },
    { t: 'pin', g: 'a2', p: 5, at: 1770000000001 },
    { t: 'noSuchTag', c: 'Hanging a Piece (One-Move Blunder)', g: 'a3', p: 6, at: 1770000000002 },
  ];
  const { store } = setup({ v1: JSON.stringify({ mistakes: rows }) });
  const r = runUpgrade(store, { now: () => NOW });
  assert.equal(r.dropped.unknownTag, 1);
  const m = norm(store.read('v2').value.progress.mistakes);
  assert.deepEqual(m.map((x) => x.t), ['fork', 'pin']);
  assert.ok(m.every((x) => !('c' in x)));
  assert.equal(categoryOf('fork'), TAG_CATEGORY.fork);
  assert.equal(validateKey('v2', { meta: { format: 2, createdAt: NOW - 5, upgradedFromV1: false, upgradeNoteShown: true, v1Hash: null }, progress: { ...emptyProgress(), mistakes: [{ t: 'fork', c: 'x', g: 'a', p: 1, at: NOW - 9 }] } }, { now: NOW }).ok, false); // c is not a stored field
});

// ---------- follow-up: caps and the upgrade ----------
function bigV1(puzzleCount, padBytes) {
  const L = { learned: {}, srs: {}, puzzles: [], stats: { reviews: 5, correct: 4 }, tips: { n: 3 }, mistakes: [] };
  for (let i = 0; i < puzzleCount; i++) {
    const id = 'g' + (1770000000000 + i).toString(36) + i;
    L.puzzles.push({ id, theme: 'From your game', level: 0, side: 'w', goal: 'best', fen: '6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1', solution: 'a1a8',
      prompt: 'White to move. Find the best move.', idea: 'From your game: you played Ra2?. This lets the other side win material. Stronger was Ra8. Sample idea text number ' + i + ' for the made-up fixture.' });
    L.srs['ppz:' + id] = { box: i % 8, due: 1770000000000 + i * 1000, last: 1770000000000, seen: 3, correct: 2 };
  }
  for (let i = 0; i < 300; i++) L.mistakes.push({ t: 'hang', c: TAG_CATEGORY.hang, g: 'gm' + i, p: 5, at: 1770000000000 + i });
  for (let i = 0; L.puzzles.length && JSON.stringify(L).length < padBytes; i++) L.learned['pad-level/pad-lesson-' + i] = true;
  return L;
}
await test('puzzle cap is 1000; puzzles over it are counted, and srs entries without a puzzle are counted too', () => {
  assert.equal(CAPS.puzzles, 1000);
  const L = bigV1(1100, 0);
  const { store } = setup({ v1: JSON.stringify(L) });
  const r = runUpgrade(store, { now: () => NOW });
  assert.equal(r.status, 'done');
  assert.equal(r.dropped.puzzlesOverCap, 100);
  assert.equal(r.dropped.orphanSrs, 100);
  const v2 = store.read('v2').value;
  assert.equal(v2.progress.puzzles.length, 1000);
  assert.equal(Object.keys(v2.progress.srs).length, 1000);
  assert.deepEqual(norm(v2.meta.upgradeDropped), r.dropped); // kept for the upgrade note
  assert.equal(v2.progress.puzzles[0].id, L.puzzles[100].id); // the newest are kept
});
await test('a v1 of about 800 KB upgrades and finishes, and the app can still save afterward', () => {
  const L = bigV1(1000, 800000);
  const raw = JSON.stringify(L);
  assert.ok(raw.length >= 800000 && raw.length < 830000, 'v1 size ' + raw.length);
  const { fake, store } = setup({ v1: raw, why: '1' });
  const r = runUpgrade(store, { now: () => NOW });
  assert.equal(r.status, 'done');
  assert.deepEqual(r.dropped, newDropped());
  assert.equal(store.readV1Copy().value, raw);
  const v2 = store.read('v2');
  assert.equal(v2.status, 'ok');
  assert.equal(v2.value.progress.puzzles.length, 1000);
  console.log(`     800 KB v1: ${raw.length} chars; v2 counted ${store.usedBytes()} bytes of ${SIZE_CAP}; the v1 copy is not counted`);
  assert.ok(store.usedBytes() < SIZE_CAP);
  assert.equal(store.write('v2.settings', { ...defaultSettings(), theme: 'dark' }).ok, true);
  assert.equal(store.write('v2.game', makeGame()).ok, true);
  assertV1Untouched(fake, store, raw, '1');
});
await test('a v1 whose carried data cannot fit the cap fails loudly on every start and leaves v1 alone', () => {
  const L = bigV1(1000, 0);
  for (let i = 0; i < 1000; i++) L.puzzles[i].idea = 'x'.repeat(800); // all at the string cap
  const raw = JSON.stringify(L);
  const { fake, store, events } = setup({ v1: raw });
  const r = runUpgrade(store, { now: () => NOW });
  assert.equal(r.status, 'failed');
  assert.equal(r.reason, 'cap');
  assert.ok(events.some((e) => e.reason === 'cap'));
  assert.equal(store.exists('v2'), false);
  assertV1Untouched(fake, store, raw, null);
});
await test('lesson ids are capped at 56 characters, with the length checked first', () => {
  assert.equal(LESSON_ID_MAX, 56);
  const lesson = { state: 'new', practiceDoneAt: null, tests: [], passedAt: null };
  const wrap = (k) => ({ meta: { format: 2, createdAt: NOW - 5, upgradedFromV1: false, upgradeNoteShown: true, v1Hash: null }, progress: { ...emptyProgress(), lessons: { [k]: lesson } } });
  const ok = 'a'.repeat(56);
  const long = 'a'.repeat(57);
  assert.equal(validateKey('v2', wrap(ok), { now: NOW }).ok, true);
  assert.equal(validateKey('v2', wrap(long), { now: NOW }).ok, false);
  assert.ok(RESTORE_ID.test('lp:' + ok + '-p1'));
  assert.ok(RESTORE_ID.test('lt:' + ok + '-t07'));
  assert.equal(validateKey('v2', wrap('x'.repeat(100000)), { now: NOW }).ok, false); // refused without running the pattern
});
await test('the corrupt slot is counted inside the total for every other key', () => {
  const { fake, store } = setup({ v1: FULL });
  const before = store.usedBytes();
  fake.plant(store.ns + 'v2.corrupt', 'c'.repeat(1000));
  assert.equal(store.usedBytes(), before + 2000);
  assert.equal(CORRUPT_CAP, 64 * 1024);
  assert.equal(store.usedBytes() - before, 2000); // the v1 copy is the only key left out
  fake.plant(store.ns + 'v2.v1copy', 'v'.repeat(5000));
  assert.equal(store.usedBytes(), before + 2000);
});

// ---------- follow-up: the full budget ----------
await test('full budget: 100 typical games, a copy of everything, a v1 copy and a full corrupt slot fit with 20% to spare', () => {
  const t = setup();
  const { fake, store } = t;
  const progress = emptyProgress();
  for (let i = 0; i < 30; i++) progress.puzzles.push({ ...FULL_OBJ.puzzles[0], id: 'g' + i.toString(36) + 'pz' + i });
  progress.puzzles.forEach((q) => { progress.srs['ppz:' + q.id] = { box: 2, due: NOW, last: NOW - 1000, seen: 4, correct: 3 }; });
  for (let i = 0; i < 42; i++) {
    const id = 'mate-lesson-number-' + i;
    progress.lessons[id] = { state: 'learned', practiceDoneAt: NOW - 5000, passedAt: NOW - 1000, tests: [1, 2].map((order) => ({ at: NOW - 3000, order, firstTry: Array(10).fill(true), score: 9, ms: 120000 })) };
    progress.srs['lp:' + id + '-p1'] = { box: 3, due: NOW, last: NOW - 1000, seen: 5, correct: 4 };
    progress.srs['lt:' + id + '-t07'] = { box: 1, due: NOW, last: NOW - 1000, seen: 2, correct: 1 };
  }
  for (let i = 0; i < 300; i++) progress.mistakes.push({ t: MISTAKE_TAGS[i % MISTAKE_TAGS.length], g: 'gm' + i.toString(36), p: 5 + (i % 40), at: NOW - 1000 - i });
  progress.rating = { value: 1103.25, games: 500, history: Array.from({ length: 500 }, (_, i) => ({ at: NOW - 100000 - i, botId: 'b0800', botRating: 800, result: 0.5, k: 20, before: 1100.5, after: 1103.25 })) };
  progress.tips = { n: 90 };
  progress.stats = { reviews: 400, correct: 300 };
  const v2 = { meta: { format: 2, createdAt: NOW - 9999, upgradedFromV1: true, upgradeNoteShown: true, v1Hash: hashString('x'), v1Status: 'carried', upgradeDropped: newDropped() }, progress };
  const games = Array.from({ length: 100 }, (_, i) => finishedGame(i));
  // A full corrupt slot first (it is there for good), then the real keys, each through the real write path.
  const env = { from: 'v2', at: NOW - 10, rule: 'unknownKey', truncated: true, raw: '' };
  env.raw = 'r'.repeat(CORRUPT_CAP / 2 - JSON.stringify(env).length);
  assert.equal(JSON.stringify(env).length * 2, CORRUPT_CAP);
  fake.plant(store.ns + 'v2.corrupt', JSON.stringify(env));
  // Sizes first, from the text itself, so the numbers print even when a write is refused.
  const values = { v2, 'v2.settings': defaultSettings(), 'v2.games': games };
  const sizes = {};
  for (const k of Object.keys(values)) sizes[k] = JSON.stringify(values[k]).length * 2;
  const copy = { at: NOW - 5, data: values };
  sizes['v2.beforeRestore'] = JSON.stringify(copy).length * 2;
  const v1copy = 'v'.repeat(100000);
  sizes['v2.v1copy'] = v1copy.length * 2;
  sizes['v2.corrupt'] = CORRUPT_CAP;
  const total = Object.values(sizes).reduce((a, b) => a + b, 0);
  const margin = (SIZE_CAP - total) / SIZE_CAP;
  console.log('     budget (bytes, 2 per code unit): ' + Object.entries(sizes).map(([k, n]) => k + '=' + n).join(', '));
  console.log(`     total with the v1 copy ${total} of ${SIZE_CAP}, margin ${(margin * 100).toFixed(1)}% (the v1 copy is left out of the cap check, so the cap sees ${total - sizes['v2.v1copy']})`);
  const writes = [store.write('v2', v2), store.write('v2.settings', defaultSettings()), store.write('v2.games', games), store.saveV1Copy(v1copy)];
  const wb = store.write('v2.beforeRestore', copy);
  assert.deepEqual(writes.map((w) => w.ok), [true, true, true, true], 'a write was refused: ' + JSON.stringify(writes));
  assert.equal(wb.ok, true, 'the copy of everything was refused: ' + JSON.stringify(wb));
  assert.ok(margin >= 0.2, 'less than 20% to spare');
});

console.log(`\n${passed} passed, ${failed.length} failed`);
if (failed.length) {
  console.log('Failed: ' + failed.join('; '));
  process.exit(1);
}
