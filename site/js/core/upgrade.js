// The v1 to v2 upgrade (PLAN 2.4). Runs on start when `v2` is missing.
//
// v1 (`chessTrainer.v1`) and the coach fold (`chessTrainer.whyFolded`) are never
// written or deleted: this file only reads v1 through store.readV1Raw(). The
// order makes it safe to run again: the raw copy, then settings, then `v2`
// LAST, so a present `v2` marks a finished upgrade. A write that fails leaves
// v1 alone and the next start tries again from v1, the only source.
//
// Kept: puzzles, `ppz:` review entries, mistakes, tips, stats, each through the
// same row checks as every read. Dropped: `learned`, `concept:` and `spz:`
// entries. A mistake row with an unknown tag is dropped and counted.
import {
  CAPS, MISTAKE_TAGS, PUZZLE, MISTAKE, SRS_ITEM, TIPS, STATS,
  hashString, emptyProgress, defaultSettings, validateNode,
} from './schema.js';
import { READ_FUTURE_SLACK_MS } from './storage.js';

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const pick = (o, names) => {
  const out = {};
  for (const n of names) if (Object.prototype.hasOwnProperty.call(o, n)) out[n] = o[n];
  return out;
};

export const newDropped = () => ({
  unknownTag: 0, invalid: 0, puzzlesOverCap: 0, mistakesOverCap: 0, srsOverCap: 0, orphanSrs: 0,
});

// Build the carried progress from a parsed v1. Lenient per row (a bad row is
// dropped and counted), strict in what it keeps.
export function carryV1(parsed, now) {
  const ctx = { now, futureSlackMs: READ_FUTURE_SLACK_MS };
  const dropped = newDropped();
  const progress = emptyProgress();
  const keep = (node, row) => {
    const r = validateNode(node, row, ctx);
    return r.ok ? r.value : null;
  };

  // puzzles
  if (parsed.puzzles !== undefined) {
    if (!Array.isArray(parsed.puzzles)) dropped.invalid++;
    else {
      const seen = new Set();
      for (const row of parsed.puzzles) {
        const v = isObj(row) ? keep(PUZZLE, pick(row, Object.keys(PUZZLE.fields))) : null;
        if (!v || seen.has(v.id)) { dropped.invalid++; continue; }
        seen.add(v.id);
        progress.puzzles.push(v);
      }
      if (progress.puzzles.length > CAPS.puzzles) {
        dropped.puzzlesOverCap += progress.puzzles.length - CAPS.puzzles;
        progress.puzzles = progress.puzzles.slice(-CAPS.puzzles);
      }
    }
  }

  // srs: only the personal puzzle entries whose puzzle was carried
  if (parsed.srs !== undefined) {
    if (!isObj(parsed.srs)) dropped.invalid++;
    else {
      const have = new Set(progress.puzzles.map((p) => p.id));
      let n = 0;
      for (const key of Object.keys(parsed.srs)) {
        if (!key.startsWith('ppz:')) continue; // concept: and spz: and anything else are dropped
        const row = parsed.srs[key];
        const v = isObj(row) && /^ppz:[A-Za-z0-9_-]{1,64}$/.test(key) ? keep(SRS_ITEM, pick(row, Object.keys(SRS_ITEM.fields))) : null;
        if (!v) { dropped.invalid++; continue; }
        if (!have.has(key.slice(4))) { dropped.orphanSrs++; continue; }
        if (n >= CAPS.srsEntries) { dropped.srsOverCap++; continue; }
        progress.srs[key] = v;
        n++;
      }
    }
  }

  // mistakes
  if (parsed.mistakes !== undefined) {
    if (!Array.isArray(parsed.mistakes)) dropped.invalid++;
    else {
      for (const row of parsed.mistakes) {
        if (!isObj(row)) { dropped.invalid++; continue; }
        if (typeof row.t === 'string' && !MISTAKE_TAGS.includes(row.t)) { dropped.unknownTag++; continue; }
        const v = keep(MISTAKE, pick(row, Object.keys(MISTAKE.fields))); // the category is looked up from the tag, never stored
        if (!v) { dropped.invalid++; continue; }
        progress.mistakes.push(v);
      }
      if (progress.mistakes.length > CAPS.mistakes) {
        dropped.mistakesOverCap += progress.mistakes.length - CAPS.mistakes;
        progress.mistakes = progress.mistakes.slice(-CAPS.mistakes);
      }
    }
  }

  // tips and stats
  if (parsed.tips !== undefined) {
    const v = isObj(parsed.tips) ? keep(TIPS, pick(parsed.tips, ['n'])) : null;
    if (v) progress.tips = v; else dropped.invalid++;
  }
  if (parsed.stats !== undefined) {
    const v = isObj(parsed.stats) ? keep(STATS, pick(parsed.stats, ['reviews', 'correct'])) : null;
    if (v) progress.stats = v; else dropped.invalid++;
  }
  return { progress, dropped };
}

// Returns { status: 'already' | 'done' | 'failed' | 'blocked', kind?, dropped?, reason? }.
// kind: 'fresh' (no v1), 'carried', 'unreadable' (v1 was not valid JSON; kept).
export function runUpgrade(store, { now = Date.now } = {}) {
  let v1raw;
  try {
    if (store.exists('v2')) return { status: 'already' };
    v1raw = store.readV1Raw();
  } catch (_) {
    return { status: 'blocked' };
  }

  const at = now();
  let kind = 'fresh';
  let progress = emptyProgress();
  let dropped = newDropped();
  let v1Hash = null;

  if (typeof v1raw === 'string') {
    const copy = store.saveV1Copy(v1raw); // step 2: copy first, once the upgrade can finish
    if (!copy.ok) return { status: 'failed', step: 'copy', reason: copy.reason };
    v1Hash = hashString(v1raw);
    let parsed = null;
    try { parsed = JSON.parse(v1raw); } catch (_) { parsed = null; }
    if (isObj(parsed)) {
      kind = 'carried';
      ({ progress, dropped } = carryV1(parsed, at));
    } else {
      kind = 'unreadable'; // fresh v2 plus a note; v1 and its copy are kept
    }
  }

  // step 5: settings (kept if already there and readable), then v2 last
  const have = store.read('v2.settings');
  if (have.status === 'blocked') return { status: 'blocked' };
  if (have.status !== 'ok') {
    const s = store.write('v2.settings', defaultSettings());
    if (!s.ok) return { status: 'failed', step: 'settings', reason: s.reason };
  }
  const meta = {
    format: 2,
    createdAt: at,
    upgradedFromV1: kind === 'carried',
    upgradeNoteShown: kind === 'fresh', // nothing to tell when there was no v1
    v1Hash,
    v1Status: kind === 'carried' ? 'carried' : kind === 'unreadable' ? 'unreadable' : 'none',
    upgradeDropped: dropped,
  };
  const w = store.write('v2', { meta, progress });
  if (!w.ok) return { status: 'failed', step: 'v2', reason: w.reason };
  return { status: 'done', kind, dropped };
}

// Step 6: the note is shown once; the shell calls this after showing it.
export function markUpgradeNoteShown(store) {
  const r = store.read('v2');
  if (r.status !== 'ok') return { ok: false, reason: r.status };
  if (r.value.meta.upgradeNoteShown) return { ok: true, changed: false };
  r.value.meta.upgradeNoteShown = true;
  const w = store.write('v2', r.value);
  return w.ok ? { ok: true, changed: true } : w;
}

