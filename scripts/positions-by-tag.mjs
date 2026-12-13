// Writes calibration/positions-by-tag.jsonl: positions from our own bots' saved calibration games where the coach's tags show
// a tactic that is available (a fork, pin, skewer, discovered attack, removed defender, exchange, back-rank mate or a mate).
// A by-product of T05 that lesson writers use as our own source of examples. No engine runs; the games are only read.
//
//   node scripts/positions-by-tag.mjs [--positions <start-positions.json>] [--per-tag N] [--max-bytes N] <output file> <run folder> [<run folder> ...]
//
// A run folder holds games.jsonl and meta.json. Each run's meta.json records a positionsHash; a run that played from another
// positions file is refused (pass that file with --positions). Three kinds of position, from the tag on the bot's move:
//   found    win-fork, win-pin, win-skewer, win-discovered, win-removeDefender, win-exchange: the position BEFORE the move,
//            the side to move has the tactic, and `move` is the move the bot played (it wins it).
//   missed   missedFork, missedPin, missedSkewer, missedDiscovered, missedRemove, missedExchange, missedMate: the position
//            BEFORE the move; the tactic was there and the bot did not play it, so the record has no winning move (`move` is null).
//   allowed  fork, pin, skewer, discovered, removeDefender, backRank, allowMate: the bot's move let its opponent have the tactic,
//            so the position AFTER the move (the opponent to move). Its tag is written `allowed-<tag>`. `move` is the opponent's next
//            move when that move was itself tagged win-... or mateDone, otherwise null.
// One JSON line per position (deduped by FEN, a FEN found again adds its tags):
//   { fen, side: "w" or "b" (to move), tags: [...], move: uci or null, san: san or null, run, game }
// Each tag keeps at most --per-tag positions (default 150, the first found), and the file is refused over --max-bytes (default 2 MB).
// Exit code 0 written; 3 a usage error, a positions file that does not match the runs, or a file over the limit.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { Chess } from '../site/vendor/chess.js';
import { readGames } from './calibrate.mjs';
import { positionsMismatches, checkSize } from './tag-positions.mjs';

export const FOUND = ['win-fork', 'win-pin', 'win-skewer', 'win-discovered', 'win-removeDefender', 'win-exchange'];
export const MISSED = ['missedFork', 'missedPin', 'missedSkewer', 'missedDiscovered', 'missedRemove', 'missedExchange', 'missedMate'];
export const ALLOWED = ['fork', 'pin', 'skewer', 'discovered', 'removeDefender', 'backRank', 'allowMate'];
export const PER_TAG = 150;
export const MAX_BYTES = 2000000;

// `runs` is [{ name, games }]; `positionsDoc` is a start-positions file ({ positions, heldOut }).
export function positionsByTag(runs, positionsDoc, perTag = PER_TAG) {
  const starts = new Map([...positionsDoc.positions, ...positionsDoc.heldOut].map((p) => [p.id, p.fen]));
  const byFen = new Map();
  const count = {};
  const add = (fen, tag, move, san, run, game) => {
    const cur = byFen.get(fen);
    if (cur) {
      if (cur.tags.includes(tag)) { if (!cur.move && move) { cur.move = move; cur.san = san; } return; }
      if ((count[tag] || 0) >= perTag) return;
      count[tag] = (count[tag] || 0) + 1;
      cur.tags.push(tag);
      if (!cur.move && move) { cur.move = move; cur.san = san; }
      return;
    }
    if ((count[tag] || 0) >= perTag) return;
    count[tag] = (count[tag] || 0) + 1;
    byFen.set(fen, { fen, side: fen.split(' ')[1], tags: [tag], move: move || null, san: move ? san : null, run, game });
  };
  for (const run of runs) {
    for (const g of run.games) {
      const start = starts.get(g.pos);
      if (!start) continue;
      const c = new Chess(start);
      for (let i = 0; i < g.moves.length; i++) {
        const before = c.fen();
        const u = g.moves[i];
        c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
        const rec = g.mv[i];
        if (!rec || !rec.t) continue;
        if (FOUND.includes(rec.t)) add(before, rec.t, u, rec.s, run.name, g.id);
        else if (MISSED.includes(rec.t)) add(before, rec.t, null, null, run.name, g.id);
        else if (ALLOWED.includes(rec.t)) {
          const next = g.mv[i + 1];
          const wins = next && g.moves[i + 1] && (String(next.t).startsWith('win-') || next.t === 'mateDone');
          add(c.fen(), 'allowed-' + rec.t, wins ? g.moves[i + 1] : null, wins ? next.s : null, run.name, g.id);
        }
      }
    }
  }
  return [...byFen.values()].sort((a, b) => (a.tags[0] < b.tags[0] ? -1 : a.tags[0] > b.tags[0] ? 1 : a.fen < b.fen ? -1 : a.fen > b.fen ? 1 : 0));
}

export function toJsonl(list) {
  return list.map((x) => JSON.stringify(x)).join('\n') + (list.length ? '\n' : '');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const rest = process.argv.slice(2);
  const take = (flag) => { const i = rest.indexOf(flag); if (i < 0) return null; const v = rest[i + 1]; rest.splice(i, 2); return v === undefined ? '' : v; };
  const positionsFile = take('--positions');
  const maxBytes = take('--max-bytes');
  const perTag = take('--per-tag');
  const [out, ...dirs] = rest;
  const badNum = (v) => v !== null && !(Number(v) > 0);
  if (!out || !dirs.length || positionsFile === '' || badNum(maxBytes) || badNum(perTag) || dirs.some((d) => !existsSync(d + '/games.jsonl'))) {
    console.error('usage: node scripts/positions-by-tag.mjs [--positions <start-positions.json>] [--per-tag N] [--max-bytes N] <output file> <run folder> ...');
    process.exit(3);
  }
  const positionsText = readFileSync(positionsFile || new URL('../calibration/start-positions.json', import.meta.url), 'utf8');
  const wrong = positionsMismatches(dirs, positionsText);
  if (wrong.length) { console.error('these runs played from a different positions file than the one given (positionsHash differs): ' + wrong.join(', ') + '. Pass the run\'s own file with --positions.'); process.exit(3); }
  const doc = JSON.parse(positionsText);
  const list = positionsByTag(dirs.map((d) => ({ name: d.replace(/[\\/]+$/, '').split(/[\\/]/).pop(), games: readGames(d + '/games.jsonl').games })), doc, perTag === null ? PER_TAG : Number(perTag));
  const text = toJsonl(list);
  try { checkSize(text, maxBytes === null ? MAX_BYTES : Number(maxBytes)); } catch (e) { console.error(e.message); process.exit(3); }
  writeFileSync(out, text);
  const per = {};
  for (const x of list) for (const t of x.tags) per[t] = (per[t] || 0) + 1;
  console.log(list.length + ' positions, ' + Buffer.byteLength(text) + ' bytes: ' + Object.entries(per).map(([k, v]) => k + ' ' + v).join(', '));
}
