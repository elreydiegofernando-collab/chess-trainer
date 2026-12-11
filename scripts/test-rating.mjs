// Tests the rating rules R1 to R13 (PRD 6.3; T10) on made-up games. Run with `npm test`.
// Exits non-zero on any failure.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  expectedScore, update, applyGame, displayRating, settling, resetRating, nearestBot, kFor, HISTORY_CAP, PLACEMENT_BOT_ID,
} from '../site/js/core/rating.js';
import { parseBots } from '../site/js/core/bots.js';
import { validateKey, emptyProgress } from '../site/js/core/schema.js';

const AT = Date.UTC(2026, 11, 11, 15, 0, 0);
const near = (a, b, eps = 0.005) => assert.ok(Math.abs(a - b) <= eps, `${a} is not within ${eps} of ${b}`);
const bid = (r) => 'b' + String(r).padStart(4, '0');
const game = (botRating, result, extra) => Object.assign({ at: AT, botId: bid(botRating), botRating, result, rated: true }, extra);
// A settled rating state with the given value and game count.
const st = (value, games) => ({ value, games, history: [] });
const play = (state, botRating, result) => applyGame(state, game(botRating, result));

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

test('R1 (E5): 600 beats the 1600 bot at K 40 -> +39.87, 640', () => {
  const u = update(600, 1600, 1, 40);
  near(u.expected, 0.00315, 0.00001);
  near(u.change, 39.87);
  assert.equal(Math.round(u.after), 640);
  assert.ok(u.change <= 40);
});
test('R1 through applyGame: the row keeps before 600 and after about 639.87', () => {
  const r = play(st(600, 3), 1600, 1);
  assert.equal(r.row.before, 600);
  near(r.row.after, 639.87);
  assert.equal(r.row.k, 40);
  assert.equal(r.state.value, r.row.after);
  assert.equal(r.row.botRating, 1600);
});
test('R2 (E5, K 20): the same game -> +19.94, 620', () => {
  const u = update(600, 1600, 1, 20);
  near(u.change, 19.94);
  assert.equal(Math.round(u.after), 620);
});
test('R3 (mirror): 1600 loses to the 600 bot -> -39.87, 1560', () => {
  const u = update(1600, 600, 0, 40);
  near(u.expected, 0.99685, 0.00001);
  near(u.change, -39.87);
  assert.equal(Math.round(u.after), 1560);
});
test('R4: 800 against 800 -> +20 / 0 / -20', () => {
  assert.equal(update(800, 800, 1, 40).after, 820);
  assert.equal(update(800, 800, 0.5, 40).after, 800);
  assert.equal(update(800, 800, 0, 40).after, 780);
});
test('R5: 800 beats a 1000 bot -> +30.39, 830', () => {
  const u = update(800, 1000, 1, 40);
  near(u.expected, 0.24025, 0.00001);
  near(u.change, 30.39);
  assert.equal(Math.round(u.after), 830);
});
test('R6: 800 loses to a 1000 bot -> -9.61, 790', () => {
  const u = update(800, 1000, 0, 40);
  near(u.change, -9.61);
  assert.equal(Math.round(u.after), 790);
});
test('R7 (K 20): 800 draws a 600 bot -> -5.19, 795', () => {
  const u = update(800, 600, 0.5, 20);
  near(u.expected, 0.75975, 0.00001);
  near(u.change, -5.19, 0.01);
  assert.equal(Math.round(u.after), 795);
});
test('R8 (floor): 110 loses to the 100 bot -> 100, not 89', () => {
  const u = update(110, 100, 0, 40);
  near(u.expected, 0.51439, 0.00001);
  near(u.change, -20.58);
  assert.equal(u.after, 100);
  // Through applyGame too (K 20 from game 11 here; still floors).
  const r = play(st(110, 20), 100, 0);
  assert.equal(r.state.value, 100);
  assert.equal(r.row.after, 100);
});
test('R9 (ceiling, K 20): 2790 beats the 2800 bot -> 2800', () => {
  const u = update(2790, 2800, 1, 20);
  near(u.change, 10.29);
  assert.equal(u.after, 2800);
  const r = play(st(2790, 20), 2800, 1);
  assert.equal(r.state.value, 2800);
  assert.equal(r.row.after, 2800);
});
test('R10 (placement): first game against the 400 bot sets 800 / 400 / 200, counted as rated game 1', () => {
  for (const [res, want] of [[1, 800], [0.5, 400], [0, 200]]) {
    const r = applyGame(null, game(400, res));
    assert.equal(r.state.value, want);
    assert.equal(r.state.games, 1);
    assert.equal(r.state.history.length, 1);
    assert.equal(r.row.before, want); // no formula: the stored row needs a number
    assert.equal(r.row.k, 40);
    assert.equal(r.row.botId, PLACEMENT_BOT_ID);
  }
});
test('R10 (placement): a rated game against another bot before placement changes nothing', () => {
  const r = applyGame(null, game(600, 1));
  assert.equal(r.state, null);
  assert.equal(r.row, null);
  assert.equal(r.counted, false);
});
test('R11 (K switch): the 10th rated game uses K 40, the 11th uses K 20', () => {
  let s = applyGame(null, game(400, 1)).state; // game 1 (placement)
  for (let n = 2; n <= 11; n++) s = play(s, 800, 1).state;
  assert.equal(s.games, 11);
  assert.deepEqual(s.history.map((h) => h.k), [40, 40, 40, 40, 40, 40, 40, 40, 40, 40, 20]);
  assert.equal(kFor(9), 40);
  assert.equal(kFor(10), 20);
});
test('R12 (unrated): a Hint or Take it back game, any result, changes nothing', () => {
  const s = st(812.5, 12);
  const before = JSON.stringify(s);
  for (const res of [1, 0.5, 0]) {
    const r = applyGame(s, game(1200, res, { rated: false }));
    assert.equal(r.state, s);
    assert.equal(r.row, null);
  }
  assert.equal(JSON.stringify(s), before);
  // Also before placement, even against the 400 bot.
  assert.equal(applyGame(null, game(400, 1, { rated: false })).state, null);
});
test('R13 (reset): clears the rating and its history; puzzles, lessons and the rest are untouched', () => {
  const p = emptyProgress();
  p.puzzles.push({ id: 'made-up' });
  p.lessons['mate-back-rank'] = { state: 'learned' };
  p.rating = applyGame(null, game(400, 1)).state;
  const r = resetRating(p);
  assert.equal(r.rating, null);
  assert.equal(r.puzzles, p.puzzles);
  assert.equal(r.lessons, p.lessons);
  assert.equal(r.srs, p.srs);
  assert.ok(p.rating, 'the input is not changed');
  // Placement is back: the next game against the 400 bot places again.
  assert.equal(applyGame(r.rating, game(400, 0.5)).state.value, 400);
});
test('stored unrounded, shown rounded', () => {
  const s = play(st(600, 3), 1600, 1).state;
  near(s.value, 639.87);
  assert.notEqual(s.value, Math.round(s.value));
  assert.equal(displayRating(s), 640);
  assert.equal(displayRating(null), null);
  assert.equal(displayRating(st(794.5, 1)), 795);
});
test('still settling: "3 of 10" until game 10, then null', () => {
  assert.deepEqual(settling(st(600, 3)), { done: 3, of: 10 });
  assert.equal(settling(st(600, 10)), null);
  assert.equal(settling(null), null);
});
test('history keeps the last 500 rows and the games count keeps going', () => {
  let s = applyGame(null, game(400, 1)).state;
  for (let n = 0; n < HISTORY_CAP + 20; n++) s = applyGame(s, game(400, n % 2 ? 1 : 0, { at: AT + n })).state;
  assert.equal(s.history.length, HISTORY_CAP);
  assert.equal(s.games, HISTORY_CAP + 21);
  assert.equal(s.history[HISTORY_CAP - 1].at, AT + HISTORY_CAP + 19);
});
test('stored values pass the T07 schema', () => {
  let s = applyGame(null, game(400, 1)).state;
  s = play(s, 1600, 1).state;
  s = play(s, 100, 0).state;
  const p = emptyProgress();
  p.rating = s;
  const r = validateKey('v2', { meta: { format: 2, createdAt: AT, upgradedFromV1: false, upgradeNoteShown: false, v1Hash: null }, progress: p }, { now: AT + 1000 });
  assert.equal(r.ok, true, JSON.stringify(r));
});
test('a game whose row T07 would refuse throws (fractional at, botRating 2850, bad botId)', () => {
  assert.throws(() => applyGame(st(800, 12), game(1200, 1, { at: AT + 0.5 })), /stored shape/);
  assert.throws(() => applyGame(st(800, 12), game(2850, 1)), /stored shape/);
  assert.throws(() => applyGame(st(800, 12), game(1200, 1, { botId: 'bot-x' })), /stored shape/);
  assert.throws(() => applyGame(null, game(400, 1, { at: 5 })), /stored shape/);
  assert.throws(() => applyGame(null, game(400, 1, { botId: 'b0400', botRating: 400.5 })), /stored shape/);
});
test('applyGame does not change its input', () => {
  const s = applyGame(null, game(400, 1)).state;
  const snap = JSON.stringify(s);
  play(s, 900, 1);
  assert.equal(JSON.stringify(s), snap);
});
test('bad input is refused plainly', () => {
  assert.throws(() => update(800, 800, 2, 40));
  assert.throws(() => update(800, 800, 1, 30));
  assert.throws(() => update(NaN, 800, 1, 40));
  assert.throws(() => applyGame(null, game(400, 'win')));
  assert.throws(() => applyGame({ value: 'x', games: 1, history: [] }, game(400, 1)));
  assert.throws(() => nearestBot(NaN, [{ rating: 100 }]));
  assert.throws(() => nearestBot(500, []));
});
test('expected score is 0.5 at equal ratings and symmetric', () => {
  assert.equal(expectedScore(900, 900), 0.5);
  near(expectedScore(900, 1100) + expectedScore(1100, 900), 1, 1e-12);
});

const bots = parseBots(JSON.parse(readFileSync(new URL('../site/data/bots.json', import.meta.url), 'utf8'))).bots;
test('near you: a tie goes to the lower bot (650 gives the 600 bot)', () => {
  assert.equal(nearestBot(650, bots).rating, 600);
  assert.equal(nearestBot(650, bots).id, 'b0600');
  assert.equal(nearestBot(650, [...bots].reverse()).rating, 600, 'the list order does not matter');
  assert.equal(nearestBot(2750, bots).rating, 2700);
});
test('near you: compares the shown (rounded) rating: stored 650.3 shows 650 and gives the 600 bot', () => {
  assert.equal(nearestBot(650.3, bots).rating, 600);
  assert.equal(nearestBot(650.49, bots).rating, 600);
  assert.equal(nearestBot(649.6, bots).rating, 600);
  assert.equal(nearestBot(650.5, bots).rating, 700); // shows 651
});
test('near you: nearest otherwise, and the ends hold', () => {
  assert.equal(nearestBot(651, bots).rating, 700);
  assert.equal(nearestBot(649.5, bots).rating, 600);
  assert.equal(nearestBot(100, bots).rating, 100);
  assert.equal(nearestBot(2800, bots).rating, 2800);
  assert.equal(nearestBot(100.0001, bots).rating, 100);
});

console.log(`\n${passed} passed, ${failed.length} failed`);
if (failed.length) {
  console.log('Failed: ' + failed.join('; '));
  process.exit(1);
}
