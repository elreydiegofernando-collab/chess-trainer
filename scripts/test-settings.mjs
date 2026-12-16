// Tests the saved-settings merge (site/js/settings.js). Run with `npm test`.
import { mergeSettings } from '../site/js/settings.js';

const saved = { mode: 'computer', side: 'b', coach: true, diff: 2, cct: false };
const cases = [
  { name: 'normal play saves mode, side and Coach',
    old: saved, cur: { practice: false, hasEngine: true, mode: 'passplay', side: 'w', coach: false, diff: 1, cct: true },
    want: { mode: 'passplay', side: 'w', coach: false, diff: 1, cct: true } },
  { name: 'practice keeps saved mode and side, saves the Coach change',
    old: saved, cur: { practice: true, hasEngine: true, mode: 'passplay', side: 'w', coach: false, diff: 3, cct: true },
    want: { mode: 'computer', side: 'b', coach: false, diff: 3, cct: true } },
  { name: 'no engine keeps saved mode, side and Coach (Checks box changed)',
    old: saved, cur: { practice: false, hasEngine: false, mode: 'passplay', side: 'w', coach: false, diff: 2, cct: true },
    want: { mode: 'computer', side: 'b', coach: true, diff: 2, cct: true } },
  { name: 'nothing saved yet, no engine: no forced values are written',
    old: null, cur: { practice: false, hasEngine: false, mode: 'passplay', side: 'w', coach: false, diff: 0, cct: false },
    want: { diff: 0, cct: false } },
  { name: 'bad saved value (a string) is ignored',
    old: 'junk', cur: { practice: true, hasEngine: true, mode: 'passplay', side: 'w', coach: false, diff: 0, cct: false },
    want: { coach: false, diff: 0, cct: false } },
];
let bad = 0;
for (const c of cases) {
  const got = JSON.stringify(Object.entries(mergeSettings(c.old, c.cur)).sort());
  const want = JSON.stringify(Object.entries(c.want).sort());
  if (got === want) console.log('ok   ' + c.name);
  else { bad++; console.log('FAIL ' + c.name + '\n  got  ' + got + '\n  want ' + want); }
}
if (bad) { console.error(bad + ' failed'); process.exit(1); }
console.log('Settings tests passed.');
