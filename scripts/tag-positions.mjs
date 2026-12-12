// Collects positions from saved calibration games where the coach tagged a bot move with a tactic
// (a fork, pin, skewer, discovered attack, removed defender, back-rank mate and the like, missed or
// allowed): a by-product of T05 that lesson writers can use as our own source of examples.
// No engine runs. The position is the one BEFORE the tagged move.
//
//   node scripts/tag-positions.mjs <output file> <run folder> [<run folder> ...]
//
// One JSON line per position: { tag, fen, san, uci, bot, loss, run, game }. A position appears once
// per tag; each tag keeps at most 40 positions (the first found), so the file stays small. It refuses
// to write more than 1 MB. Exit code 0 written, 3 a usage error or a file over the limit.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { Chess } from '../site/vendor/chess.js';
import { readGames } from './calibrate.mjs';

export const TACTIC_TAGS = ['fork', 'pin', 'skewer', 'discovered', 'removeDefender', 'backRank', 'allowMate', 'mateThreat', 'missedMate', 'missedFork', 'missedPin', 'missedSkewer', 'missedDiscovered', 'missedRemove', 'missedFree', 'missedExchange', 'hang'];
export const PER_TAG = 40;
export const MAX_BYTES = 1000000;

// `runs` is [{ name, games }]; `positionsDoc` is calibration/start-positions.json.
export function tacticPositions(runs, positionsDoc, perTag = PER_TAG) {
  const starts = new Map([...positionsDoc.positions, ...positionsDoc.heldOut].map((p) => [p.id, p.fen]));
  const seen = new Set();
  const count = {};
  const out = [];
  for (const run of runs) {
    for (const g of run.games) {
      const start = starts.get(g.pos);
      if (!start) continue;
      const c = new Chess(start);
      for (let i = 0; i < g.moves.length; i++) {
        const fen = c.fen();
        const u = g.moves[i];
        const rec = g.mv[i];
        c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
        if (!rec || !TACTIC_TAGS.includes(rec.t)) continue;
        const key = fen + '|' + rec.t;
        if (seen.has(key) || (count[rec.t] || 0) >= perTag) continue;
        seen.add(key);
        count[rec.t] = (count[rec.t] || 0) + 1;
        out.push({ tag: rec.t, fen, san: rec.s, uci: u, bot: rec.b, loss: rec.l, run: run.name, game: g.id });
      }
    }
  }
  return out.sort((a, b) => (a.tag < b.tag ? -1 : a.tag > b.tag ? 1 : 0));
}

export function toJsonl(list) {
  return list.map((x) => JSON.stringify(x)).join('\n') + (list.length ? '\n' : '');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [out, ...dirs] = process.argv.slice(2);
  if (!out || !dirs.length || dirs.some((d) => !existsSync(d + '/games.jsonl'))) {
    console.error('usage: node scripts/tag-positions.mjs <output file> <run folder> ...');
    process.exit(3);
  }
  const doc = JSON.parse(readFileSync(new URL('../calibration/start-positions.json', import.meta.url), 'utf8'));
  const list = tacticPositions(dirs.map((d) => ({ name: d.replace(/[\\/]+$/, '').split(/[\\/]/).pop(), games: readGames(d + '/games.jsonl').games })), doc);
  const text = toJsonl(list);
  if (Buffer.byteLength(text) > MAX_BYTES) { console.error('too big: ' + Buffer.byteLength(text) + ' bytes (limit ' + MAX_BYTES + ')'); process.exit(3); }
  writeFileSync(out, text);
  const per = {};
  for (const x of list) per[x.tag] = (per[x.tag] || 0) + 1;
  console.log(list.length + ' positions, ' + Buffer.byteLength(text) + ' bytes: ' + Object.entries(per).map(([k, v]) => k + ' ' + v).join(', '));
}
