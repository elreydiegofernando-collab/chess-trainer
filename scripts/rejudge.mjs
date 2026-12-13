// Judges a finished run again from its saved per-move labels (games.jsonl), with the marks as
// they stand now, and writes REJUDGED.md and rejudged-summary.json beside the run's own files.
// The original RESULTS.md, summary.json and results.csv are never touched. No engine runs.
//   node scripts/rejudge.mjs calibration/results/t04-round2
//
// Several runs of one sitting can be judged together (T05):
//   node scripts/rejudge.mjs --combine [--overwrite] <final bots.json> <output folder> <run folder> <run folder> ...
// It writes COMBINED.md and combined-summary.json in the output folder. For each pair it keeps the
// run with the most games for it, and only when both bots are the same in that run as in the final
// bots.json (see combineRuns in calibrate.mjs); what it left out is listed. It refuses (exit 3) runs from
// different sittings (a run with no recorded sitting counts as unknown), runs judged with different mark
// sets, and an existing COMBINED.md in the output folder unless --overwrite is given.
//
// Exit code, as calibrate.mjs (exitCodeFor): 0 every mark is met, 1 a mark is not met, 3 a usage
// error or capped searches in the games, 4 no mark failed but at least one could not be judged.
// The marks are the set named in the run's meta.json (markSet, t04 when it has none).
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { summarize, evaluateMarks, tablesMarkdown, readGames, combineRuns, combineProblems, exitCodeFor } from './calibrate.mjs';

const args = process.argv.slice(2);

if (args[0] === '--combine') {
  const overwrite = args.includes('--overwrite');
  const [, botsFile, outDir, ...dirs] = args.filter((a) => a !== '--overwrite');
  if (!botsFile || !outDir || !dirs.length || !existsSync(botsFile) || dirs.some((d) => !existsSync(d + '/games.jsonl') || !existsSync(d + '/meta.json') || !existsSync(d + '/bots.json'))) {
    console.error('usage: node scripts/rejudge.mjs --combine [--overwrite] <final bots.json> <output folder> <run folder> ...');
    process.exit(3);
  }
  if (existsSync(outDir + '/COMBINED.md') && !overwrite) {
    console.error(outDir + '/COMBINED.md already exists; pass --overwrite to replace it');
    process.exit(3);
  }
  const finalText = readFileSync(botsFile, 'utf8');
  const runs = dirs.map((d) => ({ name: d.replace(/[\\/]+$/, '').split(/[\\/]/).pop(), meta: JSON.parse(readFileSync(d + '/meta.json', 'utf8')), botsText: readFileSync(d + '/bots.json', 'utf8'), games: readGames(d + '/games.jsonl').games }));
  const problems = combineProblems(runs);
  if (problems.length) {
    for (const p of problems) console.error('cannot combine: ' + p);
    process.exit(3);
  }
  const combined = combineRuns(runs, finalText);
  const set = runs[0].meta.markSet || 't04'; // combineProblems made sure every run has the same one
  const summary = summarize(combined.games, runs[runs.length - 1].meta.positionCounts);
  const marks = evaluateMarks(summary, set);
  mkdirSync(outDir, { recursive: true });
  const meta = { ...runs[runs.length - 1].meta, name: 'combined: ' + runs.map((r) => r.name).join(', '), round: 'all', started: runs[0].meta.started, botsHash: createHash('sha256').update(finalText).digest('hex') };
  const notes = '\n\nJudged together from the saved per-move labels of ' + runs.length + ' runs of one sitting. Each pair is taken from the run that played it most, and only when both bots are the same as in the final bots.json.\n\n' + combined.sources.map((s) => '- ' + s.pair + ': ' + s.games + ' games from ' + s.run).join('\n') + '\n' + (combined.notes.length ? '\nLeft out:\n\n' + combined.notes.map((n) => '- ' + n).join('\n') + '\n' : '');
  writeFileSync(outDir + '/COMBINED.md', tablesMarkdown(meta, summary, marks, 'combined', 2).replace('\n\n', notes + '\n\n'));
  writeFileSync(outDir + '/combined-summary.json', JSON.stringify({ summary, marks, sources: combined.sources, notes: combined.notes }, null, 2) + '\n');
  for (const [k, m] of Object.entries(marks.marks)) console.log((m.ok === true ? 'MET      ' : m.ok === false ? 'NOT MET  ' : 'not judged ') + m.text + ' [' + k + ']');
  for (const r of marks.reports || []) console.log('reported  ' + r);
  for (const n of combined.notes) console.log('left out  ' + n);
  console.log('overall: ' + marks.status);
  process.exit(exitCodeFor(true, summary.cappedSearches, marks.status));
}

const dir = (args[0] || '').replace(/[\/]+$/, '');
if (!dir || !existsSync(dir + '/games.jsonl') || !existsSync(dir + '/meta.json')) {
  console.error('usage: node scripts/rejudge.mjs <run folder with games.jsonl and meta.json>');
  process.exit(3);
}
const meta = JSON.parse(readFileSync(dir + '/meta.json', 'utf8'));
const old = existsSync(dir + '/summary.json') ? JSON.parse(readFileSync(dir + '/summary.json', 'utf8')) : {};
const { games } = readGames(dir + '/games.jsonl');
const summary = summarize(games, meta.positionCounts);
const marks = evaluateMarks(summary, meta.markSet || 't04');
const note = 'Re-judged from the saved per-move labels under the ruled hang measure (the coach\'s `hang` tag, 12/11/2026). Nothing was played again. The run\'s own RESULTS.md is unchanged. Older records have no unclamped loss, so that column repeats the clamped one.\n\n';
const md = tablesMarkdown({ ...meta, name: meta.name + ' (re-judged)' }, summary, marks, 'finished, re-judged', old.maxEngines === undefined ? 2 : old.maxEngines);
writeFileSync(dir + '/REJUDGED.md', md.replace('\n\n', '\n\n' + note));
writeFileSync(dir + '/rejudged-summary.json', JSON.stringify({ summary, marks }, null, 2) + '\n');
for (const [k, m] of Object.entries(marks.marks)) console.log((m.ok === true ? 'MET      ' : m.ok === false ? 'NOT MET  ' : 'not judged ') + m.text + ' [' + k + ']');
for (const r of marks.reports || []) console.log('reported  ' + r);
console.log('overall: ' + marks.status);
process.exit(exitCodeFor(true, summary.cappedSearches, marks.status));
