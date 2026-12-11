// The v2 storage shape: allow lists, caps and id patterns (PLAN 2.4, PRD 7.0).
// Shared by reads, the v1 upgrade and (T16) Restore. No page access: runs in Node.
//
// The validator walks THIS schema, never the data, so nesting depth is bounded
// by the schema. It returns a fresh copy built field by field; the parsed input
// is never merged or handed on. Id-keyed maps are objects with no prototype.
//
// Pre-release note: the keys, ids and formats below ship together in 3.0.0 and
// are permanent from then on. After release a new field an older 3.x would reject
// needs a `format` bump (PLAN 2.4, P-L5).

export const FORMAT = 2;

// ---- Caps (frozen) ----
export const CAPS = Object.freeze({
  puzzles: 1000,
  mistakes: 500,
  srsEntries: 1000,
  lessons: 200,
  lessonTests: 50,
  games: 100,
  ratingHistory: 500,
  moves: 1000,
});

// ---- Key names under the namespace ----
export const KEYS = Object.freeze([
  'v2', 'v2.settings', 'v2.games', 'v2.game', 'v2.task',
  'v2.beforeRestore', 'v2.v1copy', 'v2.corrupt',
]);
// "Start fresh" never removes these.
export const PROTECTED_KEYS = Object.freeze(['v2.corrupt', 'v2.beforeRestore', 'v2.v1copy']);
// Keys that hold JSON checked by this schema. The other two hold raw text.
export const JSON_KEYS = Object.freeze(['v2', 'v2.settings', 'v2.games', 'v2.game', 'v2.task', 'v2.beforeRestore']);

// ---- The coach's mistake names (kept in step with TAG_INFO in why.js by a test) ----
export const MISTAKE_TAGS = Object.freeze([
  'hang', 'threat', 'exchange', 'trade', 'fork', 'pin', 'skewer', 'discovered', 'removeDefender',
  'allowMate', 'backRank', 'mateThreat', 'missedMate', 'missedFree', 'missedFork', 'missedPin',
  'missedSkewer', 'missedDiscovered', 'missedRemove', 'missedExchange', 'stalemate', 'earlyQueen',
  'twice', 'undeveloped', 'center', 'castleLost', 'kingCenter', 'shield', 'passer', 'passerAllowed',
  'activeKing', 'opposition',
]);
// The category of each mistake tag. A stored mistake row holds only the tag;
// its category is looked up here (a test keeps this equal to TAG_INFO in why.js).
const C = {
  hang: 'Hanging a Piece (One-Move Blunder)',
  threat: "Missing the Opponent's Immediate Threat",
  trade: 'Losing Material in a Simple Exchange (Miscounting Captures)',
  tactic: 'Falling for Basic Tactics (Forks, Pins, Skewers, Discovered Attacks)',
  loose: 'Allowing or Missing Double Attacks and Loose-Piece Tactics',
  mate: 'Failing to Recognize Checkmate Threats (Back-Rank, Smothered, etc.)',
  endgame: 'Endgame Technique Errors (Conversion and Defense)',
  develop: 'Neglecting Development in the Opening',
  castle: 'Delaying Castling / King-Safety Neglect',
  shield: "Weakening the King's Pawn Shield",
  kingEnd: 'Mishandling Opposition, Zugzwang, and King Activity in Pawn Endings',
};
export const TAG_CATEGORY = Object.freeze({
  hang: C.hang, threat: C.threat, exchange: C.trade, trade: C.trade, fork: C.tactic, pin: C.tactic,
  skewer: C.tactic, discovered: C.tactic, removeDefender: C.loose, allowMate: C.mate, backRank: C.mate,
  mateThreat: C.threat, missedMate: C.mate, missedFree: C.loose, missedFork: C.loose, missedPin: C.tactic,
  missedSkewer: C.tactic, missedDiscovered: C.tactic, missedRemove: C.loose, missedExchange: C.trade,
  stalemate: C.endgame, earlyQueen: C.develop, twice: C.develop, undeveloped: C.develop, center: C.develop,
  castleLost: C.castle, kingCenter: C.castle, shield: C.shield, passer: C.endgame, passerAllowed: C.endgame,
  activeKing: C.kingEnd, opposition: C.kingEnd,
});
export const categoryOf = (tag) => (Object.prototype.hasOwnProperty.call(TAG_CATEGORY, tag) ? TAG_CATEGORY[tag] : null);
export const GRADES = Object.freeze(['book', 'best', 'excellent', 'good', 'inaccuracy', 'mistake', 'blunder']);
// A finished game keeps its grades as one character per ply (a string, not a list).
// '.' is a ply with no grade (a bot move); 'N' is one of his moves that was not graded.
export const GRADE_CODES = Object.freeze({
  B: 'best', E: 'excellent', G: 'good', I: 'inaccuracy', M: 'mistake', X: 'blunder', K: 'book', N: 'notGraded', '.': null,
});
const GRADE_STRING = /^[BEGIMXKN.]*$/;

// ---- Id patterns (frozen) ----
export const RESTORE_ID = /^[a-z]{2,8}:[A-Za-z0-9_-]{1,64}$/;
export const REVIEW_PREFIXES = Object.freeze(['lp', 'lt', 'ppz']);
export const BOT_ID = /^b(0[1-9]|1[0-9]|2[0-8])00$/; // b0100 to b2800
// Capped at 56 so `lp:<id>-p1` and `lt:<id>-t07` still fit the 64-character review id.
export const LESSON_ID_MAX = 56;
export const LESSON_ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const PLAIN_ID = /^[A-Za-z0-9_-]{1,64}$/;
const FEN = /^[pnbrqkPNBRQK1-8/]{1,90} [wb] (-|[KQkq]{1,4}) (-|[a-h][36]) [0-9]{1,3} [0-9]{1,4}$/;
const UCI = /^[a-h][1-8][a-h][1-8][qrbn]?$/;
const BANNED_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

// Dates: not before 1/1/2020; "past" stamps may be at most the slack past now;
// "due" dates may sit up to 1000 days ahead.
export const MIN_TS = 1577836800000;
export const DAY_MS = 86400000;
const DUE_MAX_MS = 1000 * DAY_MS;

// ---- Hash (change detection only, not security) ----
export function hashString(str) {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507);
  h1 ^= Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507);
  h2 ^= Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  const n = 4294967296 * (2097151 & h2) + (h1 >>> 0);
  return str.length + '-' + n.toString(16).padStart(14, '0');
}

// ---- Node builders ----
const str = (max, re) => ({ k: 'str', max, re: re || null });
const int = (min, max) => ({ k: 'int', min, max });
const num = (min, max) => ({ k: 'num', min, max });
const bool = () => ({ k: 'bool' });
const oneOf = (values) => ({ k: 'enum', values });
const ts = (due) => ({ k: 'ts', due: !!due });
const nullable = (of) => ({ k: 'nullable', of });
const arr = (item, max) => ({ k: 'arr', item, max });
const map = (keyOk, value, max) => ({ k: 'map', keyOk, value, max });
const obj = (fields, opt) => ({ k: 'obj', fields, opt: new Set(opt || []) });

export class Refusal extends Error {
  constructor(rule, path) {
    super(rule);
    this.rule = rule;
    this.path = path;
  }
}

function walk(node, v, ctx, path) {
  switch (node.k) {
    case 'nullable':
      return v === null ? null : walk(node.of, v, ctx, path);
    case 'bool':
      if (typeof v !== 'boolean') throw new Refusal('wrongType', path);
      return v;
    case 'int':
    case 'num': {
      if (typeof v !== 'number') throw new Refusal('wrongType', path);
      if (!Number.isFinite(v)) throw new Refusal('notFinite', path);
      if (node.k === 'int' && !Number.isInteger(v)) throw new Refusal('notWhole', path);
      if (v < node.min || v > node.max) throw new Refusal('outOfRange', path);
      return v;
    }
    case 'ts': {
      if (typeof v !== 'number') throw new Refusal('wrongType', path);
      if (!Number.isFinite(v)) throw new Refusal('notFinite', path);
      if (!Number.isInteger(v)) throw new Refusal('notWhole', path);
      const top = ctx.now + (node.due ? DUE_MAX_MS : ctx.futureSlackMs);
      if (v < MIN_TS || v > top) throw new Refusal('badDate', path);
      return v;
    }
    case 'str': {
      if (typeof v !== 'string') throw new Refusal('wrongType', path);
      if (v.length > node.max) throw new Refusal('tooLong', path);
      // Control characters other than tab and newline are never stored.
      if (/[\u0000-\u0008\u000b-\u001f\u007f-\u009f]/.test(v)) throw new Refusal('controlChar', path);
      if (node.re && !node.re.test(v)) throw new Refusal('badPattern', path);
      return v;
    }
    case 'enum': {
      if (!node.values.includes(v)) throw new Refusal('notAllowed', path);
      return v;
    }
    case 'arr': {
      if (!Array.isArray(v)) throw new Refusal('wrongType', path);
      if (v.length > node.max) throw new Refusal('overCap', path);
      const out = [];
      for (let i = 0; i < v.length; i++) out.push(walk(node.item, v[i], ctx, path + '[]'));
      return out;
    }
    case 'map': {
      if (v === null || typeof v !== 'object' || Array.isArray(v)) throw new Refusal('wrongType', path);
      const keys = Object.keys(v);
      if (keys.length > node.max) throw new Refusal('overCap', path);
      const out = Object.create(null);
      for (const key of keys) {
        if (BANNED_KEYS.has(key)) throw new Refusal('bannedKey', path);
        if (!node.keyOk(key)) throw new Refusal('badId', path);
        out[key] = walk(node.value, v[key], ctx, path + '{}');
      }
      return out;
    }
    case 'obj': {
      if (v === null || typeof v !== 'object' || Array.isArray(v)) throw new Refusal('wrongType', path);
      const keys = Object.keys(v);
      for (const key of keys) {
        if (BANNED_KEYS.has(key)) throw new Refusal('bannedKey', path);
        if (!Object.prototype.hasOwnProperty.call(node.fields, key)) throw new Refusal('unknownKey', path);
      }
      const out = {};
      for (const name of Object.keys(node.fields)) {
        if (!Object.prototype.hasOwnProperty.call(v, name)) {
          if (node.opt.has(name)) continue;
          throw new Refusal('missingKey', path);
        }
        out[name] = walk(node.fields[name], v[name], ctx, path + '.' + name);
      }
      return out;
    }
    default:
      throw new Error('bad schema node');
  }
}

// ---- Shapes ----
export const PUZZLE = obj({
  id: str(64, PLAIN_ID),
  theme: str(60),
  level: int(0, 10),
  side: oneOf(['w', 'b']),
  goal: oneOf(['mate', 'best']),
  fen: str(100, FEN),
  solution: str(5, UCI),
  prompt: str(120),
  idea: str(800),
});
export const MISTAKE = obj({
  t: oneOf(MISTAKE_TAGS),
  g: str(64, PLAIN_ID),
  p: int(0, 1000),
  at: ts(false),
});
export const SRS_ITEM = obj({
  box: int(0, 7),
  due: ts(true),
  last: int(0, 4102444800000),
  seen: int(0, 1e9),
  correct: int(0, 1e9),
});
const srsKeyOk = (k) => RESTORE_ID.test(k) && REVIEW_PREFIXES.includes(k.slice(0, k.indexOf(':')));
export const TIPS = obj({ n: int(0, 1e9) });
export const STATS = obj({ reviews: int(0, 1e9), correct: int(0, 1e9) });
export const RATING_ROW = obj({
  at: ts(false),
  botId: str(5, BOT_ID),
  botRating: int(100, 2800),
  result: oneOf([1, 0.5, 0]),
  k: oneOf([20, 40]),
  before: num(100, 2800),
  after: num(100, 2800),
});
const LESSON = obj({
  state: oneOf(['new', 'read', 'learned']),
  practiceDoneAt: nullable(ts(false)),
  tests: arr(obj({
    at: ts(false),
    order: int(0, 100),
    firstTry: arr(bool(), 10),
    score: int(0, 10),
    ms: int(0, 1e8),
  }), CAPS.lessonTests),
  passedAt: nullable(ts(false)),
});
export const GAME = obj({
  id: str(64, PLAIN_ID),
  mode: oneOf(['play', 'practice', 'drill']),
  botId: str(5, BOT_ID),
  botRating: int(100, 2800),
  side: oneOf(['w', 'b']),
  seed: int(0, 4294967295),
  startFen: str(100, FEN),
  moves: arr(str(5, UCI), CAPS.moves),
  grades: arr(nullable(oneOf(GRADES)), CAPS.moves),
  events: arr(obj({ ply: int(0, CAPS.moves), type: oneOf(['move', 'message', 'grade', 'botMove']) }), 2 * CAPS.moves),
  replyMs: arr(int(0, 3600000), CAPS.moves),
  rated: bool(),
  placement: bool(),
  openingId: nullable(str(64, PLAIN_ID)),
  practiceState: nullable(oneOf(['inLine', 'left', 'caughtUp', 'finished'])),
  pending: oneOf(['me', 'bot']),
  capped: arr(int(0, CAPS.moves), CAPS.moves),
  startedAt: ts(false),
  updatedAt: ts(false),
  result: nullable(oneOf([1, 0.5, 0])),
}, ['result']);
// A finished game, compact: no events (they matter only while the game is in progress,
// and v2.game keeps them). Everything Review and Copy for Claude need is here.
export const GAME_DONE = obj({
  id: str(64, PLAIN_ID),
  mode: oneOf(['play', 'practice', 'drill']),
  botId: str(5, BOT_ID),
  botRating: int(100, 2800),
  side: oneOf(['w', 'b']),
  seed: int(0, 4294967295),
  startFen: str(100, FEN),
  moves: arr(str(5, UCI), CAPS.moves),
  grades: str(CAPS.moves, GRADE_STRING),
  replyMs: arr(int(0, 3600000), CAPS.moves),
  capped: arr(int(0, CAPS.moves), CAPS.moves),
  result: nullable(oneOf([1, 0.5, 0])),
  rated: bool(),
  placement: bool(),
  openingId: nullable(str(64, PLAIN_ID)),
  startedAt: ts(false),
  endedAt: ts(false),
});
const TASK = obj({
  kind: oneOf(['lesson', 'practice', 'test', 'review']),
  ref: str(70, /^[A-Za-z0-9:_-]{1,70}$/),
  step: int(0, 1000),
  startedAt: ts(false),
  updatedAt: ts(false),
});
export const SETTINGS = obj({
  theme: oneOf(['light', 'dark']),
  gradesOn: bool(),
  textSize: oneOf(['normal', 'large']),
  reduceMotion: bool(),
  lastSide: oneOf(['white', 'black', 'random']),
  lastBotId: nullable(str(5, BOT_ID)),
  lastBackupAt: nullable(ts(false)),
}, ['theme', 'gradesOn', 'textSize', 'reduceMotion', 'lastSide', 'lastBotId', 'lastBackupAt']);
const V2 = obj({
  meta: obj({
    format: int(FORMAT, FORMAT),
    createdAt: ts(false),
    upgradedFromV1: bool(),
    upgradeNoteShown: bool(),
    v1Hash: nullable(str(30, /^[0-9]{1,9}-[0-9a-f]{14}$/)),
    v1Status: oneOf(['none', 'carried', 'unreadable']),
    upgradeDropped: obj({
      unknownTag: int(0, 1e9), invalid: int(0, 1e9), puzzlesOverCap: int(0, 1e9),
      mistakesOverCap: int(0, 1e9), srsOverCap: int(0, 1e9), orphanSrs: int(0, 1e9),
    }),
  }, ['v1Status', 'upgradeDropped']),
  progress: obj({
    rating: nullable(obj({ value: num(100, 2800), games: int(0, 1e6), history: arr(RATING_ROW, CAPS.ratingHistory) })),
    lessons: map((k) => k.length <= LESSON_ID_MAX && LESSON_ID.test(k), LESSON, CAPS.lessons),
    srs: map(srsKeyOk, SRS_ITEM, CAPS.srsEntries),
    puzzles: arr(PUZZLE, CAPS.puzzles),
    mistakes: arr(MISTAKE, CAPS.mistakes),
    tips: TIPS,
    stats: STATS,
    timing: obj({}),
  }),
});
const CORRUPT_ENVELOPE = obj({
  from: str(30),
  at: ts(false),
  rule: str(30),
  truncated: bool(),
  raw: str(32768),
});

const GAMES = arr(GAME_DONE, CAPS.games);
// The one-slot copy before a Restore: the parsed values of the keys it copies,
// stored as one object (serialized once, no JSON text inside JSON).
const BEFORE_RESTORE = obj({
  at: ts(false),
  data: obj({ v2: V2, 'v2.settings': SETTINGS, 'v2.games': GAMES, 'v2.game': GAME, 'v2.task': TASK }, ['v2', 'v2.settings', 'v2.games', 'v2.game', 'v2.task']),
});

const NODES = {
  v2: V2,
  'v2.settings': SETTINGS,
  'v2.games': GAMES,
  'v2.game': GAME,
  'v2.task': TASK,
  'v2.beforeRestore': BEFORE_RESTORE,
};

export function defaultSettings() {
  return { theme: 'light', gradesOn: true, textSize: 'normal', reduceMotion: false, lastSide: 'white', lastBotId: null, lastBackupAt: null };
}
export function emptyProgress() {
  return {
    rating: null,
    lessons: Object.create(null),
    srs: Object.create(null),
    puzzles: [],
    mistakes: [],
    tips: { n: 0 },
    stats: { reviews: 0, correct: 0 },
    timing: {},
  };
}

function makeCtx(ctx) {
  const now = ctx && typeof ctx.now === 'number' ? ctx.now : Date.now();
  const slack = ctx && typeof ctx.futureSlackMs === 'number' ? ctx.futureSlackMs : DAY_MS;
  return { now, futureSlackMs: slack };
}

// Check a shape node against a value. Returns { ok: true, value } with a fresh
// copy, or { ok: false, rule, path }. The path comes from the schema, never
// from the data, so a message built from it echoes nothing the file held.
export function validateNode(node, value, ctx) {
  try {
    return { ok: true, value: walk(node, value, makeCtx(ctx), '$') };
  } catch (e) {
    if (e instanceof Refusal) return { ok: false, rule: e.rule, path: e.path };
    return { ok: false, rule: 'invalid', path: '$' };
  }
}

// Check one stored key's JSON value.
export function validateKey(name, value, ctx) {
  const node = NODES[name];
  if (!node) return { ok: false, rule: 'unknownKeyName', path: '$' };
  const r = validateNode(node, value, ctx);
  if (!r.ok) return r;
  // A finished game has one grade character for each ply.
  const lists = name === 'v2.games' ? [r.value] : name === 'v2.beforeRestore' && r.value.data['v2.games'] ? [r.value.data['v2.games']] : [];
  for (const list of lists) {
    for (const g of list) if (g.grades.length !== g.moves.length) return { ok: false, rule: 'gradesLength', path: '$.grades' };
  }
  if (name === 'v2.settings') r.value = Object.assign(defaultSettings(), r.value);
  return r;
}

// The envelope kept in v2.corrupt is checked on read like everything else.
export function validateCorrupt(value, ctx) {
  return validateNode(CORRUPT_ENVELOPE, value, ctx);
}
