// T04 follow-ups to the T03 round 2 review (S1 to S4, N1, N3). Pure logic: no engine, quick.
// Each case fails without its change (proved by a temporary break, see the T04 report).
import { readFileSync } from 'node:fs';
import { Chess } from '../site/vendor/chess.js';
import { parseBots, labelMoves, chooseMove } from '../site/js/core/bots.js';

let failures = 0;
function check(name, ok, detail) {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' (' + detail + ')' : ''));
  if (!ok) failures++;
}

const raw = JSON.parse(readFileSync(new URL('../site/data/bots.json', import.meta.url), 'utf8'));
const roster = parseBots(raw);
const mock = (lines) => ({ search: async () => ({ best: lines[0].pv[0], score: lines[0].score, lines, capped: false }) });
const profile = { candidates: 6, mistakeChance: 0, mistakeKinds: { hangs: 1 }, temperature: 10000, capturePull: 0, seesThreats: true, seesTwoMove: false };
const bot = { id: 'bT', rating: 500, kind: 'tuned', nodes: 1000, capMs: 2000, profile };
const pick = async (b, fen, lines, seed, ply = 0) => chooseMove(b, { fen, seed, ply, engine: mock(lines) });

// S1: a winning bot converts. Three winning moves 500 apart: the bot must take the best one.
{
  const fen = 'rnbqkbnr/pppp1ppp/8/4p3/8/5P2/PPPPP1PP/RNBQKBNR w KQkq - 0 2';
  const lines = [{ depth: 8, score: { cp: 2500 }, pv: ['e2e4'] }, { depth: 8, score: { cp: 2000 }, pv: ['d2d4'] }, { depth: 8, score: { cp: 1500 }, pv: ['b1c3'] }];
  const b = { ...bot, profile: { ...profile, temperature: 20, seesThreats: false } };
  const seen = new Set();
  for (let i = 0; i < 60; i++) seen.add((await pick(b, fen, lines, 's' + i)).uci);
  check('S1: at +25 a bot still tells +25 from +15 and always plays the best move', seen.size === 1 && seen.has('e2e4'), [...seen].join(' '));
  const mates = [{ depth: 8, score: { mate: 4 }, pv: ['d2d4'] }, { depth: 8, score: { cp: 3000 }, pv: ['e2e4'] }];
  const seenM = new Set();
  for (let i = 0; i < 30; i++) seenM.add((await pick(b, fen, mates, 'm' + i)).uci);
  check('S1: a slow mate still outranks the highest centipawn score', seenM.size === 1 && seenM.has('d2d4'), [...seenM].join(' '));
}

// S2: pins keyed by the pinned square and the piece behind it.
{
  // Ba5 already pins Nc3 to Ke1. After h3, Bb4 slides along the same line: the same pin, not a new one.
  const L = labelMoves('4k3/8/8/b7/8/2N5/7P/4K3 w - - 0 1');
  check('S2: a pin that already exists is not "allows a pinning move next" when the pinner can slide along it', L.h2h3.pinNext === false && L.h2h3.pin === false, JSON.stringify({ n: L.h2h3.pinNext, p: L.h2h3.pin }));
  // A real new pin is still found: the knight on b1 can walk to c3 or d2 into the bishop's line.
  const L2 = labelMoves('4k3/8/8/8/1b6/8/7P/1N2K3 w - - 0 1');
  check('S2: walking into a pin is still labeled (Nd2 and Nc3), a quiet move is not', L2.b1d2.pin === true && L2.b1c3.pin === true && L2.e1f1.pin === false);
  // A pin the bot did not make and cannot stop is not a new pin for any quiet move.
  check('S2: the same pin stays the same pin after a quiet pawn move (pin label false)', labelMoves('4k3/8/8/b7/8/2N5/7P/4K3 w - - 0 1').h2h4.pin === false);
}

// S3: the hang threshold is 3 points (a defended rook taken by a knight nets 2: not a hang).
{
  const L = labelMoves('4k3/2n5/8/3R4/4P3/8/8/4K3 w - - 0 1');
  check('S3: Rd5 guarded by a pawn and attacked by a knight (net 2) is not a hang', L.e1d1.hangs === false);
  const L2 = labelMoves('4k3/2n5/8/3B4/4P3/8/8/4K3 w - - 0 1');
  check('S3: a bishop attacked by a knight and guarded by a pawn is not a hang either', L2.e1d1.hangs === false);
  const L3 = labelMoves('4k3/2n5/8/3R4/8/8/8/4K3 w - - 0 1');
  check('S3: the same rook with no guard (net 5) is a hang', L3.e1d1.hangs === true);
}

// S4: a candidate that loses under 100 is never filtered out and never a mistake.
{
  const fen = '7k/8/2p5/8/8/8/3Q4/4K3 w - - 0 1'; // Qd5 hangs the queen to the pawn
  const sound = [{ depth: 8, score: { cp: 0 }, pv: ['d2d3'] }, { depth: 8, score: { cp: -20 }, pv: ['d2d5'] }];
  const bad = [{ depth: 8, score: { cp: 0 }, pv: ['d2d3'] }, { depth: 8, score: { cp: -500 }, pv: ['d2d5'] }];
  const watcher = { ...bot, profile: { ...profile, temperature: 10000, seesThreats: true } };
  const seenSound = new Set();
  const seenBad = new Set();
  for (let i = 0; i < 80; i++) {
    seenSound.add((await pick(watcher, fen, sound, 'a' + i)).uci);
    seenBad.add((await pick(watcher, fen, bad, 'a' + i)).uci);
  }
  check('S4: a labeled hang that loses 20 is not filtered out by "sees threats"', seenSound.has('d2d5'), [...seenSound].join(' '));
  check('S4: a labeled hang that loses 500 is still filtered out', !seenBad.has('d2d5'), [...seenBad].join(' '));
  const roll = { ...bot, profile: { ...profile, mistakeChance: 1, mistakeKinds: { hangs: 1 }, seesThreats: false } };
  const m1 = await pick(roll, fen, sound, 'r');
  const m2 = await pick(roll, fen, bad, 'r');
  check('S4: a mistake roll never picks the sound labeled hang (it plays a normal move)', m1.how === 'normal', m1.how + ' ' + m1.uci);
  check('S4: a mistake roll does pick a labeled hang that really loses', m2.how === 'mistake' && m2.uci === 'd2d5' && m2.mistakeKind === 'hangs', m2.how + ' ' + m2.uci);
  const unknown = { search: async () => ({ best: 'd2d3', score: null, lines: [], capped: true }) };
  const m3 = await chooseMove(roll, { fen, seed: 'r', ply: 0, engine: unknown });
  check('S4: with no engine lines the losses are unknown, so a mistake is still allowed', m3.how === 'mistake' && m3.uci === 'd2d5', m3.how + ' ' + m3.uci);
}

// N1: parseBots checks mistakeKinds.
{
  const refuses = (edit) => { const d = JSON.parse(JSON.stringify(raw)); edit(d); try { parseBots(d); return false; } catch (_) { return true; } };
  check('N1: a tuned bot with no mistakeKinds is refused', refuses((d) => { delete d.bots[5].profile.mistakeKinds; }));
  check('N1: a negative mistake weight is refused', refuses((d) => { d.bots[5].profile.mistakeKinds.hangs = -1; }));
  check('N1: a weight that is not a number is refused', refuses((d) => { d.bots[5].profile.mistakeKinds.hangs = '3'; }) && refuses((d) => { d.bots[5].profile.mistakeKinds.hangs = null; }));
  check('N1: weights of 0 and an empty list are accepted', !refuses((d) => { d.bots[5].profile.mistakeKinds.hangs = 0; }) && !refuses((d) => { d.bots[5].profile.mistakeKinds = {}; }));
  check('N1: the shipped roster still loads', roster.bots.length === 28);
}

// N3: a pinned guard does not count as defending.
{
  // Qd8 takes Nd5. Bc4 "guards" d5 but is pinned to Kf1 by Ba6, so it cannot take back.
  const pinned = labelMoves('3qk3/8/b7/3N4/2B5/1P6/7P/5K2 w - - 0 1');
  check('N3: a knight guarded only by a pinned bishop is a hang', pinned.h2h3.hangs === true);
  const free = labelMoves('3qk3/8/b7/3N4/2B5/1P6/7P/6K1 w - - 0 1');
  check('N3: the same knight with the bishop free to take back is not a hang', free.h2h3.hangs === false);
  check('N3: both positions are legal and white to move', new Chess('3qk3/8/b7/3N4/2B5/1P6/7P/5K2 w - - 0 1').turn() === 'w');
}

// T05 S5 (T03 round 2 review): the discovered-attack label counts any target worth 3 or more,
// and a line that was already open is not "new" because a gate move captured a guard.
{
  // Black Re8, Ne6 (the gate) and White's undefended Ne3 on the open e-file: any quiet move leaves Ne6 free to uncover the rook.
  const knight = labelMoves('4r3/6k1/4n3/8/8/4N3/6PP/7K w - - 0 1');
  check('S5: a discovered attack on an undefended knight (worth 3) is labeled', knight.h1g1.discovered === true);
  check('S5: moving the knight off the file removes the label', knight.e3c4.discovered === false);
  const pawn = labelMoves('4r3/6k1/4n3/8/8/4P3/6PP/7K w - - 0 1');
  check('S5: a pawn behind the gate is not a target (worth 1)', pawn.h1g1.discovered === false);
  // The false positive: Re8 already hits the guarded Re3 (Bf4 guards it). Nd5 is a gate for Rd8 > Rd1 (Rd1 guarded, equal value: no attack),
  // and Nxf4 takes the guard of Re3. The e-file line was open before, so this is not a discovered attack.
  const guarded = labelMoves('3rr1k1/5ppp/8/3n4/5B2/4R3/6PP/3RK3 w - - 0 1');
  check('S5: a gate move that only captures the guard of a rook on an already open line is not a discovered attack', guarded.g2g3.discovered === false);
  // Control: the same position with Rd1 unguarded (king on h1): the knight leaving does uncover an attack on a loose rook.
  const loose = labelMoves('3rr1k1/5ppp/8/3n4/5B2/4R3/6PP/3R3K w - - 0 1');
  check('S5: with Rd1 unguarded the same gate move is a discovered attack', loose.g2g3.discovered === true);
}

console.log(failures ? failures + ' FAILED' : 'bot follow-up tests passed');
process.exit(failures ? 1 : 0);
