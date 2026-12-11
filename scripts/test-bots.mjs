// Tests the 28 bots (site/data/bots.json, site/js/core/bots.js, rng.js) in Node, on the
// same engine code and engine build the page uses.
//
//   node scripts/test-bots.mjs           quick: every bot plays up to QUICK_PLIES plies (npm test)
//   node scripts/test-bots.mjs --full    every bot plays to the end of a real game (several minutes)
//
//   1. the roster: 28 bots, the approved names, ratings, style words, glyphs and kinds
//   2. the "how it plays" line is built from the style words and never names a mistake kind
//   3. the random source repeats from a seed and differs between seeds
//   4. move labels (hangs, mate in 1, fork, pin) on made-up positions
//   5. the tuned picker follows its profile (checked with a stand-in engine)
//   6. 28 bots x 1 game each, every move legal, the game played to its end (full) or to the ply cap (quick)
//   7. same seed twice gives the same game for bots 100 to 1300; a different seed differs; a resumed game repeats
//   8. node budgets: "go nodes" equals the bot's budget and the engine's own `info nodes` stays inside it
//   9. every engine-kind bot sends UCI_LimitStrength true and UCI_Elo = its rating; every tuned bot sends no limit
import { readFileSync } from 'node:fs';
import { Chess } from '../site/vendor/chess.js';
import { BOT_ID } from '../site/js/core/schema.js';
import { hash, seeded, rngFor, pickWeighted } from '../site/js/core/rng.js';
import { parseBots, howItPlays, labelMoves, chooseMove, searchOptions } from '../site/js/core/bots.js';
import { openEngine, playGame, START_FEN } from './lib/match.mjs';

const FULL = process.argv.includes('--full');
const QUICK_PLIES = 8; // quick mode: plies per game
const FULL_PLIES = 400; // full mode: far above any real game; reaching it is reported
const NODE_SLACK = 3000; // the engine checks its node count every few hundred nodes, so it can end a little past the budget
const RUN_LIMIT = FULL ? 1800000 : 150000;
const started = Date.now();
const watchdog = setTimeout(() => {
  console.log('FAIL whole run exceeded ' + RUN_LIMIT + ' ms (hang)');
  process.exit(1);
}, RUN_LIMIT);

let failures = 0;
function check(name, ok, detail) {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' (' + detail + ')' : ''));
  if (!ok) failures++;
}

const MIDDLE = 'r1bq1rk1/2p1bppp/p2p1n2/np2p3/4P3/1BP2N1P/PP1P1PP1/RNBQR1K1 w - - 1 10';

// ---- 1. The roster ----
const raw = JSON.parse(readFileSync(new URL('../site/data/bots.json', import.meta.url), 'utf8'));
const APPROVED = [
  [100, 'Pip', 'Quick', 'Greedy', 'pawn'], [200, 'Dot', 'Careful', 'Patient', 'pawn'], [300, 'Fizz', 'Bold', 'Quick', 'pawn'], [400, 'Wobble', 'Greedy', 'Bold', 'pawn'],
  [500, 'Nutmeg', 'Solid', 'Patient', 'knight'], [600, 'Tilly', 'Patient', 'Careful', 'knight'], [700, 'Jory', 'Quick', 'Tricky', 'knight'], [800, 'Biscuit', 'Bold', 'Greedy', 'knight'],
  [900, 'Clover', 'Careful', 'Solid', 'bishop'], [1000, 'Hazel', 'Tricky', 'Patient', 'bishop'], [1100, 'Rusty', 'Bold', 'Sharp', 'bishop'], [1200, 'Willa', 'Solid', 'Quick', 'bishop'],
  [1300, 'Maple', 'Patient', 'Solid', 'rook'], [1400, 'Otto', 'Greedy', 'Sharp', 'rook'], [1500, 'Zane', 'Quick', 'Tricky', 'rook'], [1600, 'Brisk', 'Quick', 'Bold', 'rook'],
  [1700, 'Sable', 'Careful', 'Sharp', 'queen'], [1800, 'Quill', 'Tricky', 'Patient', 'queen'], [1900, 'Flint', 'Solid', 'Bold', 'queen'], [2000, 'Orla', 'Sharp', 'Careful', 'queen'],
  [2100, 'Bram', 'Bold', 'Greedy', 'king'], [2200, 'Kestrel', 'Quick', 'Sharp', 'king'], [2300, 'Thorne', 'Solid', 'Tricky', 'king'], [2400, 'Vesper', 'Patient', 'Sharp', 'king'],
  [2500, 'Rowan', 'Careful', 'Solid', 'king-ring'], [2600, 'Ember', 'Bold', 'Sharp', 'king-ring'], [2700, 'Argent', 'Tricky', 'Careful', 'king-ring'], [2800, 'Summit', 'Sharp', 'Solid', 'king-ring'],
];
let roster = null;
try {
  roster = parseBots(raw);
} catch (e) {
  check('bots.json loads and passes its own checks', false, e.message);
  process.exit(1);
}
const bots = roster.bots;
check('28 bots, one every 100 points from 100 to 2800', bots.length === 28 && bots.every((b, i) => b.rating === 100 * (i + 1)));
check('every id is a frozen schema id (b0100 to b2800)', bots.every((b) => BOT_ID.test(b.id) && b.id === 'b' + String(b.rating).padStart(4, '0')));
const asApproved = bots.every((b, i) => {
  const a = APPROVED[i];
  const tier = roster.tiers.find((t) => t.id === b.tier);
  return b.rating === a[0] && b.name === a[1] && b.styles[0] === a[2] && b.styles[1] === a[3] && tier && tier.glyph === a[4] && b.rating >= tier.from && b.rating <= tier.to;
});
check('names, style words and tier glyphs are exactly the approved 28', asApproved);
check('names are unique and 8 letters or fewer', new Set(bots.map((b) => b.name)).size === 28 && bots.every((b) => /^[A-Z][a-z]{1,7}$/.test(b.name)));
const kindOk = bots.every((b) => b.kind === (b.rating <= 300 ? 'random' : b.rating <= 1300 ? 'tuned' : 'engine'));
check('kinds: 100 to 300 random, 400 to 1300 tuned, 1400 to 2800 engine', kindOk && bots.filter((b) => b.kind === 'random').length === 3 && bots.filter((b) => b.kind === 'tuned').length === 10 && bots.filter((b) => b.kind === 'engine').length === 15);
const tuned = bots.filter((b) => b.kind === 'tuned');
const budgetsOk = tuned.every((b, i) => b.nodes >= 2000 && b.nodes <= 60000 && (i === 0 || b.nodes > tuned[i - 1].nodes)) &&
  bots.filter((b) => b.kind === 'engine').every((b, i, a) => b.nodes > 0 && (i === 0 || b.nodes > a[i - 1].nodes));
check('node budgets: tuned 2,000 to 60,000, rising with the rating; engine bots rising too', budgetsOk);
check('tuned profiles start weaker at 400 than at 1300 (more mistakes, looser picks)', tuned[0].profile.mistakeChance > tuned[9].profile.mistakeChance && tuned[0].profile.temperature > tuned[9].profile.temperature);

// ---- 2. "How it plays" ----
const MISTAKE_WORDS = /\b(hang|hangs|hanging|hung|pin|pins|pinned|fork|forks|forked|skewer|skewers|mate|mates|checkmate|blunder|blunders|mistake|mistakes|miss|misses|missed|overlook|overlooks|drop|drops|trade|trades|slip|slips|error|errors|weak|weakness|discovered|loses|lose|leaves|leave|gives away|give away)\b/i;
check('the word check catches a planted line', MISTAKE_WORDS.test('Likes to leave pieces hanging.') && MISTAKE_WORDS.test('Walks into a pin.') && !MISTAKE_WORDS.test('Likes to win material and sets small traps.'));
check('there are 8 style words', Object.keys(roster.styleWords).length === 8);
const allWords = Object.entries(roster.styleWords).filter(([, phrase]) => MISTAKE_WORDS.test(phrase));
check('no style phrase names a mistake kind', allWords.length === 0, allWords.map(([w]) => w).join(', '));
const badHow = bots.filter((b) => MISTAKE_WORDS.test(b.how) || b.how !== howItPlays(b.styles, roster.styleWords));
check('every "how it plays" line is built from its two style words and names no mistake kind', badHow.length === 0, badHow.map((b) => b.name).join(', '));
check('the line for Tilly reads as the approved example', bots[5].how === 'Takes its time and plays safe, simple moves.', bots[5].how);

// ---- 3. The random source ----
{
  const a = seeded(hash('g1', 7));
  const b = seeded(hash('g1', 7));
  const run = (f) => Array.from({ length: 8 }, f);
  const sa = run(a);
  check('the same (seed, ply) gives the same numbers', JSON.stringify(sa) === JSON.stringify(run(b)));
  check('a different ply or seed gives different numbers', JSON.stringify(sa) !== JSON.stringify(run(rngFor('g1', 8))) && JSON.stringify(sa) !== JSON.stringify(run(rngFor('g2', 7))));
  check('numbers stay in [0, 1)', sa.every((x) => x >= 0 && x < 1) && run(rngFor('x', 1)).every((x) => x >= 0 && x < 1));
  const r = rngFor('w', 1);
  check('pickWeighted never picks a zero weight and handles all zeros', [0, 0.3, 0.99999].every((u) => pickWeighted([0, 2, 0, 1, 0], () => u) % 2 === 1) && pickWeighted([0, 0], r) === 0);
}

// ---- 4. Labels ----
{
  const fools = 'rnbqkbnr/pppp1ppp/8/4p3/8/5P2/PPPPP1PP/RNBQKBNR w KQkq - 0 2';
  const L1 = labelMoves(fools);
  check('labels cover every legal move', Object.keys(L1).length === new Chess(fools).moves().length);
  check('mate in 1 allowed: g2g4 yes, e2e4 no', L1.g2g4.mate1 === true && L1.e2e4.mate1 === false);
  const hangPos = '4k3/8/2p5/8/8/8/3Q4/4K3 w - - 0 1';
  const L2 = labelMoves(hangPos);
  check('hangs a piece: Qd5 (taken by a pawn) yes, Qd3 no', L2.d2d5.hangs === true && L2.d2d3.hangs === false);
  check('a capture is labeled as a capture', labelMoves('4k3/8/8/3p4/4P3/8/8/4K3 w - - 0 1').e4d5.capture === true);
  const forkPos = '4k3/8/8/8/1n6/8/7P/R3K3 w - - 0 1';
  const L3 = labelMoves(forkPos);
  check('allows a knight fork: h3 (leaves Nc2 forking king and rook) yes, Ra2 (guards c2) no', L3.h2h3.fork === true && L3.a1a2.fork === false);
  const pinPos = '4k3/8/8/8/1b6/8/8/1N2K3 w - - 0 1';
  const L4 = labelMoves(pinPos);
  check('walks into a pin: Nd2 and Nc3 (block in front of the king) yes, Kf1 no', L4.b1d2.pin === true && L4.b1c3.pin === true && L4.e1f1.pin === false);
}

// ---- 5. The tuned picker follows its profile (stand-in engine, no search) ----
{
  const fools = 'rnbqkbnr/pppp1ppp/8/4p3/8/5P2/PPPPP1PP/RNBQKBNR w KQkq - 0 2';
  const mock = (lines) => ({ search: async () => ({ best: lines[0].pv[0], score: lines[0].score, lines, capped: false }) });
  const lines = [{ depth: 8, score: { cp: 30 }, pv: ['e2e4'] }, { depth: 8, score: { cp: 20 }, pv: ['d2d4'] }, { depth: 8, score: { cp: 0 }, pv: ['g2g4'] }];
  const base = { id: 'bT', rating: 500, kind: 'tuned', nodes: 1000, capMs: 2000, profile: { candidates: 6, mistakeChance: 0, mistakeKinds: { mate1: 1 }, temperature: 20, capturePull: 0, seesThreats: true, seesTwoMove: true } };
  const moveOf = async (bot, eng, seed = 's', ply = 0) => (await chooseMove(bot, { fen: fools, seed, ply, engine: eng })).uci;
  const seen = new Set();
  for (let i = 0; i < 40; i++) seen.add(await moveOf(base, mock(lines), 'k' + i));
  check('a bot that sees threats never picks the move that allows mate in 1', !seen.has('g2g4') && seen.size >= 1, [...seen].join(' '));
  const blind = { ...base, profile: { ...base.profile, seesThreats: false, temperature: 400 } };
  const seenBlind = new Set();
  for (let i = 0; i < 80; i++) seenBlind.add(await moveOf(blind, mock(lines), 'k' + i));
  check('a bot that does not see threats sometimes picks it', seenBlind.has('g2g4'), [...seenBlind].join(' '));
  const sure = { ...base, profile: { ...base.profile, mistakeChance: 1, mistakeKinds: { mate1: 1 } } };
  check('mistake chance 1 with only mate1 allowed plays the move that allows mate in 1', (await moveOf(sure, mock(lines))) === 'g2g4');
  const never = { ...base, profile: { ...base.profile, mistakeChance: 0, temperature: 1 } };
  check('mistake chance 0 and a tiny temperature plays the engine best move', (await moveOf(never, mock(lines))) === 'e2e4');
  const same = (await moveOf(blind, mock(lines), 'rep', 5)) === (await moveOf(blind, mock(lines), 'rep', 5));
  check('same seed and ply give the same choice', same);
  const only = new Chess('7k/1R6/6K1/8/8/8/8/8 b - - 0 1'); // black has one legal move: Kg8
  const forced = await chooseMove(base, { fen: only.fen(), seed: 'f', ply: 1, engine: { search: async () => { throw new Error('should not search'); } } });
  check('a forced move is played without a search', forced.uci === 'h8g8' && forced.how === 'only move', forced.uci);
  check('no legal move gives null', (await chooseMove(base, { fen: '7k/5Q2/6K1/8/8/8/8/8 b - - 0 1', seed: 'f', ply: 1, engine: mock(lines) })) === null);
}
{
  // Random bots: a pull toward captures.
  const pos = '4k3/8/8/3p4/4P3/8/8/4K3 w - - 0 1';
  const n = new Chess(pos).moves().length;
  let caps = 0;
  const pip = bots[0];
  for (let i = 0; i < 600; i++) {
    const m = await chooseMove(pip, { fen: pos, seed: 'c' + i, ply: 0, engine: null });
    if (m.uci === 'e4d5') caps++;
  }
  check('a random bot picks the capture more often than chance', caps / 600 > 2 / n, (100 * caps / 600).toFixed(0) + '% vs ' + (100 / n).toFixed(0) + '% by chance');
}

// ---- 6 to 8. The games ----
const maxPlies = FULL ? FULL_PLIES : QUICK_PLIES;
const searches = []; // one entry per engine search: { budget, max }
let cur = null;
const gameEngine = openEngine({
  onSend(cmd) {
    const m = /^go nodes (\d+)$/.exec(cmd);
    if (m) { cur = { budget: +m[1], max: 0 }; searches.push(cur); }
    else if (cmd.startsWith('go ')) { cur = { budget: -1, max: 0 }; searches.push(cur); }
  },
  onLine(line) {
    if (cur && line.startsWith('info ')) {
      const m = / nodes (\d+)/.exec(line);
      if (m) cur.max = Math.max(cur.max, +m[1]);
    }
  },
});

const isLegalLine = (moves, fen = START_FEN) => {
  const c = new Chess(fen);
  for (const u of moves) {
    const ok = c.moves({ verbose: true }).some((m) => m.from + m.to + (m.promotion || '') === u);
    if (!ok) return false;
    c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
  }
  return true;
};
const opponentOf = (i) => bots[i === 0 ? 1 : i - 1];
const games = [];
for (let i = 0; i < 28; i++) {
  const white = bots[i];
  const black = opponentOf(i);
  const from = searches.length;
  const t0 = Date.now();
  let g;
  try {
    g = await playGame({ white, black, engine: gameEngine.engine, seed: 't03-' + white.rating, maxPlies });
  } catch (e) {
    check('game ' + white.id + ' v ' + black.id + ' finished', false, e.message);
    continue;
  }
  const mine = searches.slice(from);
  games.push({ i, white, black, g, mine });
  const legal = isLegalLine(g.moves);
  const ended = g.reason !== 'ply cap';
  check('game ' + white.id + ' ' + white.name + ' (white) v ' + black.name + ': all moves legal' + (FULL ? ', played to the end' : ''), legal && g.plies > 0 && (!FULL || ended),
    g.result + ' ' + g.reason + ', ' + g.plies + ' plies, ' + (Date.now() - t0) + ' ms');
}
check('all 28 games ran', games.length === 28);

// 7. Same seed twice; a different seed; a resumed game.
for (const { white, black, g } of games.filter((x) => x.white.rating <= 1300)) {
  const again = await playGame({ white, black, engine: gameEngine.engine, seed: 't03-' + white.rating, maxPlies });
  const same = JSON.stringify(again.moves) === JSON.stringify(g.moves);
  check('same seed twice gives the same game: ' + white.id + ' v ' + black.id, same, g.plies + ' plies');
}
{
  const pick = games.find((x) => x.white.rating === 400);
  const other = await playGame({ white: pick.white, black: pick.black, engine: gameEngine.engine, seed: 'another-seed', maxPlies });
  check('a different seed gives a different game (400 bot)', JSON.stringify(other.moves) !== JSON.stringify(pick.g.moves));
  const pip = games.find((x) => x.white.rating === 100);
  const other2 = await playGame({ white: pip.white, black: pip.black, engine: gameEngine.engine, seed: 'another-seed', maxPlies });
  check('a different seed gives a different game (100 bot)', JSON.stringify(other2.moves) !== JSON.stringify(pip.g.moves));
}
for (const r of [100, 400, 1000, 1300]) {
  const x = games.find((y) => y.white.rating === r);
  let same = 0;
  let tried = 0;
  for (let ply = 0; ply < x.g.plies; ply += 4) {
    const bot = ply % 2 === 0 ? x.white : x.black;
    if (bot.rating > 1300) continue;
    tried++;
    const m = await chooseMove(bot, { fen: x.g.fens[ply], seed: 't03-' + x.white.rating, ply, engine: gameEngine.engine });
    if (m.uci === x.g.moves[ply]) same++;
  }
  check('a resumed game repeats the bot choice from its saved position: ' + r + ' game', tried > 0 && same === tried, same + ' of ' + tried);
}

// 8. Node budgets.
{
  let allOk = true;
  const notes = [];
  let worst = 0;
  for (const { white, black, mine } of games) {
    const allowed = new Set([white, black].filter((b) => b.kind !== 'random').map((b) => b.nodes));
    for (const s of mine) {
      if (!allowed.has(s.budget)) { allOk = false; notes.push('unexpected budget ' + s.budget + ' in ' + white.id); }
      if (s.max > s.budget + NODE_SLACK) { allOk = false; notes.push(white.id + ': ' + s.max + ' nodes on a budget of ' + s.budget); }
      worst = Math.max(worst, s.max - s.budget);
    }
    for (const b of [white, black].filter((x) => x.kind !== 'random')) {
      const own = mine.filter((s) => s.budget === b.nodes);
      if (!own.length) continue; // the opponent of the first game may not have searched in a short game
      if (!own.some((s) => s.max >= 0.9 * b.nodes)) { allOk = false; notes.push(b.id + ' never used its budget'); }
    }
  }
  check('node budgets respected: "go nodes" is the bot budget and the engine stays inside it', allOk && searches.length > 0, 'most over budget by ' + worst + ' nodes (allowed ' + NODE_SLACK + '); ' + searches.length + ' searches ' + notes.slice(0, 3).join('; '));
  check('random bots never reach the engine', games.filter((x) => x.white.rating === 100).every((x) => x.mine.length === 0));
}
gameEngine.close();

// ---- 9. The strength limit ----
// One engine for each group of bots. The effective state at each `go` is read from every setoption sent.
function limitRig() {
  const rig = { cmds: [], state: { limit: null, elo: null, multipv: 1 }, atGo: null };
  rig.eng = openEngine({
    onSend(cmd) {
      rig.cmds.push(cmd);
      let m = /^setoption name UCI_LimitStrength value (true|false)$/.exec(cmd);
      if (m) rig.state.limit = m[1] === 'true';
      m = /^setoption name UCI_Elo value (\d+)$/.exec(cmd);
      if (m) rig.state.elo = +m[1];
      m = /^setoption name MultiPV value (\d+)$/.exec(cmd);
      if (m) rig.state.multipv = +m[1];
      if (cmd.startsWith('go ')) rig.atGo = { limit: rig.state.limit, elo: rig.state.elo, multipv: rig.state.multipv };
    },
  });
  return rig;
}
async function limitFor(rig, bot) {
  rig.cmds.length = 0;
  rig.atGo = null;
  await chooseMove(bot, { fen: MIDDLE, seed: 'lim', ply: 0, engine: rig.eng.engine });
  return { cmds: rig.cmds.slice(), atGo: rig.atGo };
}
{
  const rig = limitRig();
  const bad = [];
  try {
    for (const bot of bots.filter((b) => b.kind === 'engine')) {
      const { cmds, atGo } = await limitFor(rig, bot);
      const iLimit = cmds.indexOf('setoption name UCI_LimitStrength value true');
      const iElo = cmds.indexOf('setoption name UCI_Elo value ' + bot.rating);
      const iGo = cmds.findIndex((c) => c.startsWith('go '));
      if (!(iLimit >= 0 && iElo >= 0 && iLimit < iGo && iElo < iGo && atGo && atGo.limit === true && atGo.elo === bot.rating && atGo.multipv === 1)) bad.push(bot.id);
    }
  } finally {
    rig.eng.close();
  }
  check('every engine-kind bot (1400 to 2800) sends UCI_LimitStrength true and UCI_Elo = its rating before the search', bad.length === 0, bad.join(', ') || '15 bots');
}
{
  const rig = limitRig(); // fresh: nothing has set a limit
  const bad = [];
  try {
    for (const bot of bots.filter((b) => b.kind === 'tuned')) {
      const { cmds, atGo } = await limitFor(rig, bot);
      const iGo = cmds.findIndex((c) => c.startsWith('go '));
      const anyElo = cmds.some((c) => c.includes('UCI_Elo'));
      const anyOn = cmds.some((c) => c === 'setoption name UCI_LimitStrength value true');
      if (!(iGo >= 0 && !anyElo && !anyOn && atGo && atGo.limit !== true && atGo.multipv === bot.profile.candidates)) bad.push(bot.id);
    }
  } finally {
    rig.eng.close();
  }
  check('every tuned bot (400 to 1300) sends no strength limit, and searches with its MultiPV', bad.length === 0, bad.join(', ') || '10 bots');
}
{
  // The search options themselves, so a missing limitElo cannot hide behind the engine's own defaults.
  const eng = bots.filter((b) => b.kind === 'engine').every((b) => searchOptions(b).limitElo === b.rating && searchOptions(b).multipv === 1 && searchOptions(b).kind === 'bot');
  const tun = bots.filter((b) => b.kind === 'tuned').every((b) => !('limitElo' in searchOptions(b)) && searchOptions(b).multipv === 6 && searchOptions(b).kind === 'bot');
  check('search options: engine bots carry limitElo = rating, tuned bots carry none', eng && tun && searchOptions(bots[0]) === null);
}
{
  // A tuned bot right after an engine bot on the same engine: the limiter is switched OFF before its search.
  const state = { limit: null };
  let atGo = null;
  const eng = openEngine({
    onSend(cmd) {
      const m = /^setoption name UCI_LimitStrength value (true|false)$/.exec(cmd);
      if (m) state.limit = m[1] === 'true';
      if (cmd.startsWith('go ')) atGo = state.limit;
    },
  });
  try {
    await chooseMove(bots[19], { fen: MIDDLE, seed: 'a', ply: 0, engine: eng.engine });
    const on = atGo;
    await chooseMove(bots[9], { fen: MIDDLE, seed: 'a', ply: 0, engine: eng.engine });
    check('a tuned bot after an engine bot runs with the limiter off', on === true && atGo === false, 'engine bot ' + on + ', tuned bot ' + atGo);
  } finally {
    eng.close();
  }
}

clearTimeout(watchdog);
console.log((FULL ? 'full' : 'quick') + ' mode, ' + ((Date.now() - started) / 1000).toFixed(1) + ' s');
console.log(failures ? failures + ' FAILED' : 'bot tests passed');
process.exit(failures ? 1 : 0);
