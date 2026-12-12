// Collects positions from saved calibration games where the coach tagged a bot move with a tactic
// (a fork, pin, skewer, discovered attack, removed defender, back-rank mate and the like, missed or
// allowed): a by-product of T05 that lesson writers can use as our own source of examples.
// No engine runs. The position is the one BEFORE the tagged move.
//
//   node scripts/tag-positions.mjs [--positions <start-positions.json>] <output file> <run folder> [<run folder> ...]
//
// The start positions come from --positions (default the repo's calibration/start-positions.json). Each run's meta.json records
// a positionsHash; a run that played from another file is refused (pass that file with --positions).
// One JSON line per position: { tag, fen, san, uci, bot, loss, run, game }. A position appears once
// per tag; each tag keeps at most 40 positions (the first found), so the file stays small. It refuses
// to write more than 1 MB (--max-bytes N lowers that, for tests). Exit code 0 written, 3 a usage error, a positions
// file that does not match the runs, or a file over the limit.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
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

// The runs' start positions must be the ones the positions file holds: each run's meta.json records positionsHash
// (sha256 of the file's text). Returns the names of the runs that played from another file (a run with no meta.json is not checked).
export function positionsMismatches(runDirs, positionsText) {
  const hash = createHash('sha256').update(positionsText).digest('hex');
  const bad = [];
  for (const d of runDirs) {
    if (!existsSync(d + '/meta.json')) continue;
    const meta = JSON.parse(readFileSync(d + '/meta.json', 'utf8'));
    if (meta.positionsHash && meta.positionsHash !== hash) bad.push(d.replace(/[\\/]+$/, '').split(/[\\/]/).pop());
  }
  return bad;
}

// The size limit: more than `limit` bytes is refused before anything is written. Returns the byte count.
export function checkSize(text, limit = MAX_BYTES) {
  const n = Buffer.byteLength(text);
  if (n > limit) throw new Error('too big: ' + n + ' bytes (limit ' + limit + ')');
  return n;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const rest = process.argv.slice(2);
  const take = (flag) => { const i = rest.indexOf(flag); if (i < 0) return null; const v = rest[i + 1]; rest.splice(i, 2); return v === undefined ? '' : v; };
  const positionsFile = take('--positions');
  const maxBytes = take('--max-bytes'); // a test aid: lowers the size limit
  const [out, ...dirs] = rest;
  if (!out || !dirs.length || positionsFile === '' || maxBytes === '' || (maxBytes !== null && !(Number(maxBytes) > 0)) || dirs.some((d) => !existsSync(d + '/games.jsonl'))) {
    console.error('usage: node scripts/tag-positions.mjs [--positions <start-positions.json>] <output file> <run folder> ...');
    process.exit(3);
  }
  const positionsText = readFileSync(positionsFile || new URL('../calibration/start-positions.json', import.meta.url), 'utf8');
  const wrong = positionsMismatches(dirs, positionsText);
  if (wrong.length) { console.error('these runs played from a different positions file than the one given (positionsHash differs): ' + wrong.join(', ') + '. Pass the run\'s own file with --positions.'); process.exit(3); }
  const doc = JSON.parse(positionsText);
  const list = tacticPositions(dirs.map((d) => ({ name: d.replace(/[\\/]+$/, '').split(/[\\/]/).pop(), games: readGames(d + '/games.jsonl').games })), doc);
  const text = toJsonl(list);
  try { checkSize(text, maxBytes === null ? MAX_BYTES : Number(maxBytes)); } catch (e) { console.error(e.message); process.exit(3); }
  writeFileSync(out, text);
  const per = {};
  for (const x of list) per[x.tag] = (per[x.tag] || 0) + 1;
  console.log(list.length + ' positions, ' + Buffer.byteLength(text) + ' bytes: ' + Object.entries(per).map(([k, v]) => k + ' ' + v).join(', '));
}
