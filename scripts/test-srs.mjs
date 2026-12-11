// Tests the review schedule (T10): local-day due times, the ladder, a miss, daylight saving.
// The times are made up and passed in. The test runs itself again with TZ=America/New_York,
// so it gives the same answer on any machine, including a UTC runner. Run with `npm test`.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ZONE = 'America/New_York';
if (process.env.TZ !== ZONE) {
  const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url)], { env: { ...process.env, TZ: ZONE }, stdio: 'inherit', timeout: 60000 });
  process.exit(r.status === null ? 1 : r.status);
}

const { default: assert } = await import('node:assert/strict');
const { LADDER, startOfLocalDay, newItem, isDue, nextItem, dueCount } = await import('../site/js/core/srs.js');
const { validateNode, SRS_ITEM } = await import('../site/js/core/schema.js');

const MIN = 60000;
const HOUR = 60 * MIN;
const ET = (y, m, d, h = 0, mi = 0) => new Date(y, m - 1, d, h, mi, 0, 0).getTime(); // local time, TZ is New York
const Z = (y, m, d, h = 0, mi = 0) => Date.UTC(y, m - 1, d, h, mi, 0, 0);

let passed = 0;
const failed = [];
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log('ok   ' + name);
  } catch (e) {
    failed.push(name);
    console.log('FAIL ' + name + '\n     ' + String(e && e.message ? e.message : e).split('\n').join('\n     '));
  }
}

test('the test really runs in New York time', () => {
  assert.equal(process.env.TZ, ZONE);
  assert.equal(new Date(Z(2027, 1, 1, 12)).getTimezoneOffset(), 300); // EST, UTC-5
  assert.equal(new Date(Z(2027, 7, 1, 12)).getTimezoneOffset(), 240); // EDT, UTC-4
});
test('the ladder is 1, 3, 7, 16, 35, 90, 180', () => {
  assert.deepEqual([...LADDER], [1, 3, 7, 16, 35, 90, 180]);
});
test('a new item is due at once', () => {
  const now = ET(2026, 12, 11, 15);
  assert.equal(isDue(newItem(now), now), true);
  assert.equal(isDue(null, now), true);
});
test('first pass: not due one minute before the start of its due day, due at that start', () => {
  const done = ET(2026, 12, 11, 15, 0);
  const it = nextItem(newItem(done), true, done);
  assert.equal(it.box, 1);
  assert.equal(it.due, ET(2026, 12, 12, 0, 0));
  assert.equal(it.due, Z(2026, 12, 12, 5, 0));
  assert.equal(isDue(it, it.due - MIN), false);
  assert.equal(isDue(it, it.due), true);
  assert.equal(isDue(it, it.due + MIN), true);
});
test('a drill done at 9 PM is due the next morning (the start of the next local day)', () => {
  const done = ET(2026, 12, 11, 21, 0);
  const it = nextItem(newItem(done), true, done);
  assert.equal(it.due, ET(2026, 12, 12, 0, 0));
  assert.equal(isDue(it, ET(2026, 12, 11, 23, 59)), false);
  assert.equal(isDue(it, ET(2026, 12, 12, 6, 0)), true);
});
test('done at 11:59 PM and at 12:01 AM: each is due at the start of the day after its own day', () => {
  const late = nextItem(newItem(0), true, ET(2026, 12, 11, 23, 59));
  const early = nextItem(newItem(0), true, ET(2026, 12, 12, 0, 1));
  assert.equal(late.due, ET(2026, 12, 12, 0, 0));
  assert.equal(early.due, ET(2026, 12, 13, 0, 0));
});
test('a miss goes to 1 day, from any box, and counts as seen but not correct', () => {
  for (const box of [0, 1, 4, 7]) {
    const now = ET(2026, 12, 11, 15);
    const it = nextItem({ box, due: now, last: 0, seen: 5, correct: 3 }, false, now);
    assert.equal(it.box, 1);
    assert.equal(it.due, ET(2026, 12, 12, 0, 0));
    assert.equal(it.seen, 6);
    assert.equal(it.correct, 3);
  }
});
test('each correct answer climbs the ladder: 1, 3, 7, 16, 35, 90, 180 local days', () => {
  let it = newItem(ET(2026, 12, 11, 15));
  let now = ET(2026, 12, 11, 15);
  const gaps = [];
  for (let i = 0; i < 7; i++) {
    it = nextItem(it, true, now);
    assert.equal(it.box, i + 1);
    const day0 = startOfLocalDay(now);
    assert.equal(it.due, startOfLocalDay(now, LADDER[i]));
    gaps.push(Math.round((startOfLocalDay(it.due) - day0) / 86400000)); // may differ by an hour across a clock change; rounded
    now = it.due + 9 * HOUR; // he comes back at 9 AM on the due day
  }
  assert.deepEqual(gaps, [1, 3, 7, 16, 35, 90, 180]);
  assert.equal(it.box, 7);
});
test('the top of the ladder stays at 180 days', () => {
  const now = ET(2026, 12, 11, 15);
  const it = nextItem({ box: 7, due: now, last: 1, seen: 9, correct: 9 }, true, now);
  assert.equal(it.box, 7);
  assert.equal(it.due, startOfLocalDay(now, 180));
});
test('daylight saving (3/14/2027, clocks jump forward): 3 days from 3/12 lands on midnight 3/15 EDT', () => {
  const done = ET(2027, 3, 12, 21, 0); // 9 PM EST
  const it = nextItem({ box: 1, due: done, last: 1, seen: 1, correct: 1 }, true, done); // box 2 = 3 days
  assert.equal(it.box, 2);
  assert.equal(it.due, Z(2027, 3, 15, 4, 0)); // midnight EDT = 04:00 UTC (a flat 72 hours would give 05:00 UTC, 1 AM)
  assert.equal(it.due, ET(2027, 3, 15, 0, 0));
  assert.equal(isDue(it, Z(2027, 3, 15, 3, 59)), false);
  assert.equal(isDue(it, Z(2027, 3, 15, 4, 0)), true);
});
test('daylight saving: done the evening before the change, 1 day lands on midnight 3/14 EST, due exactly then', () => {
  const done = ET(2027, 3, 13, 21, 0);
  const it = nextItem(newItem(done), true, done);
  assert.equal(it.due, Z(2027, 3, 14, 5, 0));
  assert.equal(isDue(it, Z(2027, 3, 14, 4, 59)), false);
  assert.equal(isDue(it, Z(2027, 3, 14, 5, 0)), true);
});
test('daylight saving (11/7/2027, clocks fall back): 7 days from 10/31 lands on midnight 11/7 EDT', () => {
  const done = ET(2027, 10, 31, 20, 0);
  const it = nextItem({ box: 2, due: done, last: 1, seen: 2, correct: 2 }, true, done); // box 3 = 7 days
  assert.equal(it.due, Z(2027, 11, 7, 4, 0));
});
test('daylight saving (11/7/2027, clocks fall back): 16 days from 10/31 3 PM crosses it and lands on midnight 11/16 EST', () => {
  const done = ET(2027, 10, 31, 15, 0);
  const it = nextItem({ box: 3, due: done, last: 1, seen: 3, correct: 3 }, true, done); // box 4 = 16 days
  assert.equal(it.box, 4);
  assert.equal(it.due, Z(2027, 11, 16, 5, 0)); // midnight EST (start of day + 16 x 24 h would give 04:00 UTC, 11 PM on 11/15)
  assert.equal(isDue(it, Z(2027, 11, 16, 4, 59)), false);
  assert.equal(isDue(it, Z(2027, 11, 16, 5, 0)), true);
});
test('the item stays inside T07\'s stored shape', () => {
  const now = ET(2026, 12, 11, 15);
  const r = validateNode(SRS_ITEM, nextItem(newItem(now), true, now), { now });
  assert.equal(r.ok, true, JSON.stringify(r));
});
test('nextItem does not change its input; dueCount counts only the due ones', () => {
  const now = ET(2026, 12, 11, 15);
  const a = newItem(now);
  const snap = JSON.stringify(a);
  nextItem(a, true, now);
  assert.equal(JSON.stringify(a), snap);
  const items = { 'lp:a-p1': nextItem(a, true, now), 'lp:b-p1': newItem(now), 'ppz:c': { box: 3, due: now - 1, last: 1, seen: 1, correct: 1 } };
  assert.equal(dueCount(items, now), 2);
  assert.equal(dueCount(items, ET(2026, 12, 12, 0, 0)), 3);
  assert.equal(dueCount({}, now), 0);
  assert.equal(dueCount(null, now), 0);
});
test('time must be passed in as a number', () => {
  assert.throws(() => nextItem(newItem(1), true, undefined));
  assert.throws(() => isDue(newItem(1), NaN));
  assert.throws(() => startOfLocalDay('x'));
});

console.log(`\n${passed} passed, ${failed.length} failed`);
if (failed.length) {
  console.log('Failed: ' + failed.join('; '));
  process.exit(1);
}
