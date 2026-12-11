import { CAPS, RATING_ROW, validateNode } from './schema.js';

// His estimated rating (PRD 6.3, R1 to R13; PLAN T10). Pure code: no page access, no clock.
// The rating lives in progress.rating as { value, games, history } (T07's shape), or null
// before his placement game. Every function returns new objects and never changes its input.

export const PLACEMENT_BOT_ID = 'b0400';
export const PLACEMENT = Object.freeze({ win: 800, draw: 400, loss: 200 });
export const FLOOR = 100;
export const CEILING = 2800;
export const SETTLING_GAMES = 10; // K is 40 for rated games 1 to 10
export const K_SETTLING = 40;
export const K_SETTLED = 20;
export const HISTORY_CAP = CAPS.ratingHistory;

const RESULTS = [1, 0.5, 0];
const isNum = (n) => typeof n === 'number' && Number.isFinite(n);

export const clamp = (v) => Math.min(CEILING, Math.max(FLOOR, v));

// Chance of a score of 1 (win) against a bot, from the standard curve.
export function expectedScore(old, botRating) {
  return 1 / (1 + Math.pow(10, (botRating - old) / 400));
}

// K for the next rated game, given how many rated games are already counted.
export const kFor = (gamesSoFar) => (gamesSoFar < SETTLING_GAMES ? K_SETTLING : K_SETTLED);

// The standard update, floor and ceiling applied after it. Returns unrounded numbers.
export function update(old, botRating, result, k) {
  if (!isNum(old) || !isNum(botRating)) throw new Error('rating.update needs numbers');
  if (!RESULTS.includes(result)) throw new Error('rating.update: result must be 1, 0.5 or 0');
  if (k !== K_SETTLING && k !== K_SETTLED) throw new Error('rating.update: k must be 40 or 20');
  const expected = expectedScore(old, botRating);
  const change = k * (result - expected);
  return { expected, change, after: clamp(old + change) };
}

export function placementValue(result) {
  if (result === 1) return PLACEMENT.win;
  if (result === 0.5) return PLACEMENT.draw;
  if (result === 0) return PLACEMENT.loss;
  throw new Error('rating.placementValue: result must be 1, 0.5 or 0');
}

// Apply one finished Play game.
// game = { at, botId, botRating, result: 1|0.5|0, rated: boolean }
// Returns { state, row, counted }. An unrated game, or a game that is not the placement
// game before placement, changes nothing: the same state comes back, row is null.
// Placement before there is a rating: only a finished game against the 400 bot counts, and
// it sets his start with no formula (row.before = row.after, since the stored row needs a number).
// So history[0] is the placement row exactly when games === history.length (the oldest row has
// not been cut off by the cap); the `placement` flag on the game in v2.games backs it up.
// A row T07's schema would refuse (for example a fractional `at`, a botRating over 2800 or a bad
// botId) throws here, so one bad game can never make every later save of `v2` fail.
export function applyGame(state, game) {
  if (!game || typeof game !== 'object') throw new Error('rating.applyGame needs a game');
  if (!RESULTS.includes(game.result)) throw new Error('rating.applyGame: result must be 1, 0.5 or 0');
  if (!isNum(game.at) || !isNum(game.botRating)) throw new Error('rating.applyGame needs at and botRating');
  if (state !== null && state !== undefined && (!isNum(state.value) || !Number.isInteger(state.games) || !Array.isArray(state.history))) {
    throw new Error('rating.applyGame: bad rating state');
  }
  const has = state !== null && state !== undefined;
  if (game.rated !== true) return { state: has ? state : null, row: null, counted: false };

  let row;
  let value;
  if (!has) {
    if (game.botId !== PLACEMENT_BOT_ID) return { state: null, row: null, counted: false };
    value = placementValue(game.result);
    row = { at: game.at, botId: game.botId, botRating: game.botRating, result: game.result, k: K_SETTLING, before: value, after: value };
  } else {
    const k = kFor(state.games);
    const u = update(state.value, game.botRating, game.result, k);
    value = u.after;
    row = { at: game.at, botId: game.botId, botRating: game.botRating, result: game.result, k, before: state.value, after: value };
  }
  const checked = validateNode(RATING_ROW, row, { now: game.at });
  if (!checked.ok) throw new Error('rating.applyGame: the game row breaks the stored shape (' + checked.rule + ')');
  const history = (has ? state.history : []).concat([row]).slice(-HISTORY_CAP);
  return { state: { value, games: (has ? state.games : 0) + 1, history }, row, counted: true };
}

// Shown rounded to the nearest whole number; stored unrounded. null before placement.
export const displayRating = (state) => (state ? Math.round(state.value) : null);

// "Still settling, 3 of 10 games": null once settled or before placement.
export function settling(state) {
  if (!state || state.games >= SETTLING_GAMES) return null;
  return { done: state.games, of: SETTLING_GAMES };
}

// Reset: clears the rating and its history only. Everything else in progress is the same object.
export function resetRating(progress) {
  return Object.assign({}, progress, { rating: null });
}

// "Near you": the bot closest to the rating he SEES (rounded), so stored 650.3 shows 650 and gives
// the 600 bot. A tie goes to the lower bot (650 gives the 600 bot).
// `bots` is the list from parseBots (each with a numeric `rating`), in any order.
export function nearestBot(value, bots) {
  if (!isNum(value)) throw new Error('rating.nearestBot needs a number');
  if (!Array.isArray(bots) || bots.length === 0) throw new Error('rating.nearestBot needs bots');
  const shown = Math.round(value);
  let best = null;
  for (const b of bots) {
    if (!best) { best = b; continue; }
    const d = Math.abs(b.rating - shown);
    const bd = Math.abs(best.rating - shown);
    if (d < bd || (d === bd && b.rating < best.rating)) best = b;
  }
  return best;
}
