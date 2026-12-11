// Judges a finished run again from its saved per-move labels (games.jsonl), with the marks as
// they stand now, and writes REJUDGED.md and rejudged-summary.json beside the run's own files.
// The original RESULTS.md, summary.json and results.csv are never touched. No engine runs.
//   node scripts/rejudge.mjs calibration/results/t04-round2
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { summarize, evaluateMarks, tablesMarkdown, readGames } from './calibrate.mjs';

const dir = (process.argv[2] || '').replace(/[\/]+$/, '');
if (!dir || !existsSync(dir + '/games.jsonl') || !existsSync(dir + '/meta.json')) {
  console.error('usage: node scripts/rejudge.mjs <run folder with games.jsonl and meta.json>');
  process.exit(3);
}
const meta = JSON.parse(readFileSync(dir + '/meta.json', 'utf8'));
const old = existsSync(dir + '/summary.json') ? JSON.parse(readFileSync(dir + '/summary.json', 'utf8')) : {};
const { games } = readGames(dir + '/games.jsonl');
const summary = summarize(games);
const marks = evaluateMarks(summary);
const note = 'Re-judged from the saved per-move labels under the ruled hang measure (the coach\'s `hang` tag, 12/11/2026). Nothing was played again. The run\'s own RESULTS.md is unchanged. Older records have no unclamped loss, so that column repeats the clamped one.\n\n';
const md = tablesMarkdown({ ...meta, name: meta.name + ' (re-judged)' }, summary, marks, 'finished, re-judged', old.maxEngines === undefined ? 2 : old.maxEngines);
writeFileSync(dir + '/REJUDGED.md', md.replace('\n\n', '\n\n' + note));
writeFileSync(dir + '/rejudged-summary.json', JSON.stringify({ summary, marks }, null, 2) + '\n');
for (const [k, m] of Object.entries(marks.marks)) console.log((m.ok === true ? 'MET      ' : m.ok === false ? 'NOT MET  ' : 'not judged ') + m.text + ' [' + k + ']');
console.log('overall: ' + marks.status);
process.exit(marks.status === 'met' ? 0 : 1);
