// Tests the opening list and the 16 practice lines (T11; PRD 6.5, 6.6). Run with `npm run openings`
// (also part of `npm test`). Exits non-zero on any failure.
//
//   node scripts/test-openings.mjs            fast: the list, the lines, the recorded engine results
//   node scripts/test-openings.mjs --engine   also runs the engine at depth 16 on every line and
//                                             compares with the recorded results (about 1 to 2 minutes)
//
// Data under test: site/data/openings.json, openings.SOURCE.md, lines.json. When data-src/openings/
// is on this PC (it is git-ignored, so not in CI), the list is also rebuilt from the source files
// and compared byte for byte.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Chess } from '../site/vendor/chess.js';
import { positionKey, keyAfter, lineKeys, parseOpenings, parseLines, lookupOpening, nameForMoves, LINE_COUNT } from '../site/js/core/openings.js';
import { parseTsv, buildPositions } from './build-openings.mjs';
import { badName, badString, checkData, BRITISH } from './lib/content-rules.mjs';
import { verifyRecorded, engineName, LINE_DEPTH, LOSS_LIMIT, scoreToCp, movesHash } from './lib/line-check.mjs';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const read = (rel) => readFileSync(resolve(ROOT, ...rel.split('/')), 'utf8');
const WITH_ENGINE = process.argv.includes('--engine');

let passed = 0;
const failed = [];
async function test(name, fn) {
  try {
    await fn();
    passed++;
    console.log('ok   ' + name);
  } catch (e) {
    failed.push(name);
    console.log('FAIL ' + name + '\n     ' + String(e && e.message ? e.message : e).split('\n').join('\n     '));
  }
}

// ---- the data ----
const openingsText = read('site/data/openings.json');
const linesText = read('site/data/lines.json');
const sourceNote = read('site/data/openings.SOURCE.md');
const list = parseOpenings(JSON.parse(openingsText));
const linesData = JSON.parse(linesText);
const lines = parseLines(linesData);
const byId = Object.fromEntries(lines.map((l) => [l.id, l]));

// The only moves allowed to lose LOSS_LIMIT or more: line id -> plies (1 is White's first move).
// King's Gambit 2.f4 is ply 3, and the accepted line goes on from it (gate-1 question 6).
const ALLOWED_GAMBIT_PLIES = { 'kings-gambit': [3] };

// ---- the key function ----
await test('positionKey: the start position and 1.e4 (no en passant square unless a pawn can take)', () => {
  assert.equal(positionKey(new Chess().fen()), 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -');
  assert.equal(keyAfter(['e4']), 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq -');
});
await test('positionKey: an en passant square shows when a pawn can really take', () => {
  assert.equal(keyAfter(['e4', 'a6', 'e5', 'd5']).split(' ')[3], 'd6');
  assert.equal(keyAfter(['e4', 'd5']).split(' ')[3], '-', 'no white pawn can take on d6');
});
await test('positionKey: castling rights leave the key when they are lost', () => {
  assert.equal(keyAfter(['e4', 'e5', 'Ke2']).split(' ')[2], 'kq');
});
await test('positionKey: move counters never change the key (a transposition gives the same key)', () => {
  assert.equal(keyAfter(['e4', 'e5', 'Nf3', 'Nc6', 'Bc4']), keyAfter(['Nf3', 'Nc6', 'e4', 'e5', 'Bc4']));
  assert.equal(positionKey('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'), positionKey('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 7 40'));
});
await test('positionKey: a bad value is refused', () => {
  assert.throws(() => positionKey(null), TypeError);
  assert.throws(() => positionKey('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w'), TypeError);
  assert.throws(() => keyAfter(['e5']), Error, 'an illegal first move');
});
await test('side to move and castling both change the key', () => {
  const a = positionKey('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
  assert.notEqual(a, positionKey('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR b KQkq - 0 1'));
  assert.notEqual(a, positionKey('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w Kkq - 0 1'));
});

// ---- the list ----
await test('openings.json: the shape parses and holds thousands of positions', () => {
  assert.ok(list.count >= 3000, `only ${list.count} positions`);
  assert.equal(list.count, Object.keys(JSON.parse(openingsText).positions).length);
});
await test('openings.json: the position count is the one the source note records', () => {
  assert.match(sourceNote, new RegExp(`gave ${list.count} positions`), 'rebuild: the count and the note disagree');
});
await test('content check (PLAN 2.6): every string and every key, at any depth, in openings.json and lines.json passes', () => {
  assert.deepEqual(checkData(JSON.parse(openingsText)).slice(0, 5), [], 'openings.json');
  assert.deepEqual(checkData(linesData).slice(0, 5), [], 'lines.json');
});
await test('content check: every opening name passes the name rules (spaces, dashes, characters, British spelling)', () => {
  const bad = [];
  for (const [key, [, name]] of Object.entries(list.positions)) {
    const why = badName(name);
    if (why) bad.push(`${key}: ${why}`);
  }
  assert.deepEqual(bad.slice(0, 5), [], `${bad.length} names fail`);
});
await test('content check: each class of the PLAN 2.6 rule set is caught, in a value and in a key', () => {
  const ch = (...codes) => String.fromCharCode(...codes);
  const planted = {
    'a < or > character': ['Bird <b>', 'Bird > Opening'],
    'an &# character reference': ['Bird &#60;'],
    'javascript:': ['javascript:alert(1)', 'JavaScript :x'],
    'a URL': ['https://example.org/x', 'see www.example.org', 'ftp://example.org'],
    'a control character': ['Bird' + ch(0), 'Bird\nOpening', 'Bird\tOpening', 'Bird' + ch(0x85), 'Bird' + ch(0x7f)],
    'a Unicode format character': ['Bird' + ch(0x200b) + 'Opening', 'Bird' + ch(0x202e) + 'Opening', 'Bird' + ch(0xad) + 'Opening', 'Bird' + ch(0xfeff)],
    'U+2028 or U+2029': ['Bird' + ch(0x2028) + 'Opening', 'Bird' + ch(0x2029) + 'Opening'],
  };
  for (const [why, texts] of Object.entries(planted)) {
    for (const text of texts) {
      assert.equal(badString(text), why, JSON.stringify(text));
      assert.deepEqual(checkData({ a: [{ b: text }] }), [`$.a[0].b: ${why}`], 'as a value, deep');
      assert.deepEqual(checkData({ [text]: 1 }), [`$.${text} (key): ${why}`], 'as a key');
    }
  }
  assert.equal(badString('Italian Game: Giuoco Piano, Main Line'), null);
  assert.equal(badString("Queen's Gambit"), null);
  assert.equal(badString("Sicilian Defense: Najdorf; a.k.a. 'B90'"), null);
  assert.equal(badString(7), 'not a string');
  assert.deepEqual(checkData({ a: 1, b: [true, null, 'ok'] }), []);
});
await test('content check: each class of the name rules is caught', () => {
  const ch = (...codes) => String.fromCharCode(...codes);
  assert.equal(badName('Queen' + ch(0x2019) + 's Gambit'), 'a character outside printable ASCII and Latin letters', 'a typographic apostrophe is not allowed');
  assert.equal(badName('Italian Game'), null);
  assert.equal(badName('R' + ch(0xe9) + 'ti Opening'), null);
  assert.equal(badName('Sicilian ' + ch(0x2014) + ' Dragon'), 'a long dash');
  assert.equal(badName('Sicilian ' + ch(0x2013) + ' Dragon'), 'a long dash');
  assert.equal(badName(''), 'empty');
  assert.equal(badName('x'.repeat(121)), 'too long');
  assert.equal(badName(' Italian Game'), 'stray spaces');
  assert.equal(badName('French  Defense'), 'stray spaces');
  assert.equal(badName('French Defence'), 'British spelling');
  assert.equal(badName('Bird' + ch(0x200b) + ' Opening'), 'a Unicode format character');
  assert.equal(badName('<b>Bird</b>'), 'a < or > character');
  assert.equal(badName('Bird' + ch(92) + 'Opening'), 'markup or a backslash');
  assert.equal(badName('Bird {x}'), 'markup or a backslash');
  assert.equal(badName('https://example.org'), 'a URL');
  assert.equal(badName('Bird' + ch(0x4e2d)), 'a character outside printable ASCII and Latin letters');
  assert.equal(badName(42), 'empty');
});
await test('content check: the British list catches the usual words and leaves American ones alone', () => {
  for (const w of ['Defence', 'Centre Game', 'Theatre', 'Grey Opening', 'Manoeuvre', 'Labelled', 'Travelled', 'Cancelled', 'Colour', 'Honour', 'Programme', 'Organise', 'Recognised', 'Analyse', 'Judgement', 'Towards', 'Catalogue', 'Neighbour']) {
    assert.ok(BRITISH.test(w), w);
  }
  for (const w of ['Defense', 'Center Game', 'Analysis', 'Analyzed', 'Labeled', 'Traveled', 'Canceled', 'Organization', 'Fulfill', 'Enroll', 'Emphasis', 'Toward', 'Catalog', 'Judgment']) {
    assert.equal(BRITISH.test(w), false, w);
  }
});
await test('every key has the shape the app builds (no move counters)', () => {
  for (const key of Object.keys(list.positions)) assert.equal(key.split(' ').length, 4, key);
});
await test('names: the PRD 6.5 cases (E2 opening names)', () => {
  const name = (moves) => (lookupOpening(list, (() => { const c = new Chess(); moves.forEach((m) => c.move(m)); return c.fen(); })()) || {}).name;
  assert.equal(name(['e4', 'e5', 'Nf3', 'Nc6', 'Bc4']), 'Italian Game');
  assert.equal(name(['e4', 'e5', 'Nf3', 'Nc6', 'd4']), 'Scotch Game');
  assert.equal(name(['e4', 'e5', 'Nf3', 'Nc6', 'Bb5']), 'Ruy Lopez');
  assert.equal(name(['e4', 'c6']), 'Caro-Kann Defense');
  assert.equal(name(['e4', 'e5', 'f4']), "King's Gambit");
  assert.equal(name(['f3']), 'Barnes Opening', '1.f3 is in the list');
});
await test('a transposition into the Italian by 2.Bc4 Nc6 3.Nf3 gets the same name (PRD 6.5 case 4)', () => {
  const a = nameForMoves(list, ['e4', 'e5', 'Bc4', 'Nc6', 'Nf3']);
  const b = nameForMoves(list, ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4']);
  assert.equal(a.name, b.name);
  assert.equal(b.name, 'Italian Game');
});
await test('nameForMoves: a move off the list keeps the last name; an unlisted first move gives null', () => {
  assert.equal(nameForMoves(list, ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'h6', 'a3', 'a6']).name.startsWith('Italian Game'), true);
  assert.equal(nameForMoves(list, []), null);
});
await test('a bad list is refused: wrong version, bad key, bad row, bad code, bad name, __proto__ key', () => {
  const good = JSON.parse(openingsText);
  const one = Object.keys(good.positions)[0];
  const make = (fn) => { const c = structuredClone(good); fn(c); return c; };
  assert.throws(() => parseOpenings(make((c) => { c.version = 2; })));
  assert.throws(() => parseOpenings(make((c) => { c.positions['not a key'] = ['A00', 'x']; })));
  assert.throws(() => parseOpenings(make((c) => { c.positions[one] = ['A00']; })));
  assert.throws(() => parseOpenings(make((c) => { c.positions[one] = ['Z99', 'x']; })));
  assert.throws(() => parseOpenings(make((c) => { c.positions[one] = ['A00', 'a—b']; })));
  for (const bad of ['a<b', 'a&#60;', 'javascript:x', 'see https://example.org', 'see www.example.org']) {
    assert.throws(() => parseOpenings(make((c) => { c.positions[one] = ['A00', bad]; })), /bad name/, bad);
    assert.throws(() => parseLines(((d) => { d.lines[0].name = bad; return d; })(structuredClone(linesData))), /bad name/, bad);
  }
  assert.throws(() => parseOpenings(JSON.parse('{"version":1,"positions":{"__proto__":["A00","x"]}}')));
  assert.throws(() => parseOpenings(null));
  assert.throws(() => parseOpenings([]));
});
await test('the list has no built-in prototype keys to leak (lookup of "constructor" finds nothing)', () => {
  assert.equal(list.positions.constructor, undefined);
  assert.equal(list.positions['__proto__'], undefined);
});

// ---- the source note ----
await test('openings.SOURCE.md: source repository, a 40-digit commit, CC0-1.0, and a SHA-256 for each of the five files', () => {
  assert.match(sourceNote, /github\.com\/lichess-org\/chess-openings/);
  assert.match(sourceNote, /CC0-1\.0/);
  assert.match(sourceNote, /Source commit: [0-9a-f]{40}\n/);
  for (const f of ['a.tsv', 'b.tsv', 'c.tsv', 'd.tsv', 'e.tsv']) assert.match(sourceNote, new RegExp(`  - ${f}: [0-9a-f]{64} \\(\\d+ rows\\)`));
});
await test('openings.SOURCE.md and openings.json: rebuilt from the source files, byte for byte (when data-src is on this PC)', () => {
  const dir = resolve(ROOT, 'data-src', 'openings');
  if (!existsSync(dir)) {
    console.log('     note: data-src/openings/ is not here (git-ignored); the rebuild comparison was skipped');
    return;
  }
  const rows = [];
  for (const f of ['a.tsv', 'b.tsv', 'c.tsv', 'd.tsv', 'e.tsv']) {
    const bytes = readFileSync(resolve(dir, f));
    const sha = createHash('sha256').update(bytes).digest('hex');
    assert.ok(sourceNote.includes(`${f}: ${sha}`), `${f}: the note does not hold this file's SHA-256`);
    rows.push(...parseTsv(bytes.toString('utf8')));
  }
  const { positions } = buildPositions(rows);
  assert.equal(JSON.stringify({ version: 1, positions }) + '\n', openingsText);
  const commit = /^Commit:\s*([0-9a-f]{40})/m.exec(readFileSync(resolve(dir, 'SOURCE.txt'), 'utf8'));
  assert.ok(commit && sourceNote.includes(`Source commit: ${commit[1]}`));
});
await test('the build reads rows right: move numbers dropped, a bad header or row refused, a transposition keeps the longer row', () => {
  const rows = parseTsv('eco\tname\tpgn\nC50\tItalian Game\t1. e4 e5 2. Nf3 Nc6 3. Bc4\nB00\tA\t1. e4\n');
  assert.deepEqual(rows[0].moves, ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4']);
  assert.throws(() => parseTsv('name\teco\tpgn\n'));
  assert.throws(() => parseTsv('eco\tname\tpgn\nC50\tonly two\n'));
  const t = buildPositions([
    { eco: 'B00', name: 'Short', moves: ['e4'] },
    { eco: 'B00', name: 'Long', moves: ['Nf3', 'Nc6', 'Ng1', 'Nb8', 'e4'] },
    { eco: 'B00', name: 'Tie', moves: ['Nf3', 'Nc6', 'Ng1', 'Nb8', 'e4'] },
  ]);
  assert.equal(Object.keys(t.positions).length, 1);
  assert.equal(t.collisions, 2);
  assert.equal(Object.values(t.positions)[0][1], 'Long', 'more moves wins; a tie keeps the earlier row');
  assert.throws(() => buildPositions([{ eco: 'A00', name: 'Bad', moves: ['e5'] }]), 'an illegal move stops the build');
});

// ---- the 16 lines ----
await test('lines.json: exactly 16 lines, 8 as White and 8 as Black, each id once', () => {
  assert.equal(lines.length, LINE_COUNT);
  assert.equal(lines.filter((l) => l.side === 'white').length, 8);
  assert.equal(lines.filter((l) => l.side === 'black').length, 8);
  assert.equal(new Set(lines.map((l) => l.id)).size, 16);
});
await test('lines: the 16 openings the PRD names (8 White, 8 Black) are the 16 lines', () => {
  const want = ['Italian Game', 'London System', "Queen's Gambit", 'Scotch Game', 'Vienna Game', 'Ruy Lopez', 'English Opening', "King's Gambit",
    'Sicilian Defense', 'French Defense', 'Caro-Kann Defense', 'Scandinavian Defense', "Italian Game from Black's side", "Queen's Gambit Declined", 'Slav Defense', "King's Indian Defense"];
  assert.deepEqual(lines.map((l) => l.name), want);
});
await test('lines: every move is legal and the line is about 8 moves each side (14 to 18 plies)', () => {
  for (const l of lines) {
    const c = new Chess();
    for (const san of l.moves) assert.ok(c.move(san), `${l.id}: ${san}`);
    assert.ok(l.moves.length >= 14 && l.moves.length <= 18, `${l.id}: ${l.moves.length} plies`);
    assert.equal(c.isGameOver(), false, `${l.id} ends the game`);
  }
});
await test('lines: the Black lines open with the move that puts the opening on the board (1.e4 or 1.d4), the White lines with the opening move', () => {
  const first = Object.fromEntries(lines.map((l) => [l.id, l.moves[0]]));
  for (const l of lines.filter((x) => x.side === 'black')) assert.ok(['e4', 'd4'].includes(first[l.id]), l.id);
  assert.equal(first.english, 'c4');
  assert.equal(byId['kings-gambit'].moves[2], 'f4');
});
await test('lines: the Italian from Black\'s side is the Giuoco Piano (3...Bc5), not the Two Knights', () => {
  const m = byId['italian-black'].moves;
  assert.deepEqual(m.slice(0, 6), ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5']);
  assert.equal(nameForMoves(list, m.slice(0, 6)).name.startsWith('Italian Game: Giuoco Piano'), true);
});
await test('lines: no two lines are the same, and none is a prefix of another', () => {
  for (const a of lines) for (const b of lines) {
    if (a === b) continue;
    assert.notEqual(a.moves.join(' '), b.moves.join(' '));
    assert.equal(b.moves.join(' ').startsWith(a.moves.join(' ')), false, `${a.id} is a prefix of ${b.id}`);
  }
});
await test('lines: each line is in the list (its moves reach a listed position that carries the opening\'s name)', () => {
  const stem = { 'italian-white': 'Italian Game', london: 'London System', 'queens-gambit': "Queen's Gambit", scotch: 'Scotch Game', vienna: 'Vienna Game', 'ruy-lopez': 'Ruy Lopez',
    english: 'English Opening', 'kings-gambit': "King's Gambit", sicilian: 'Sicilian Defense', french: 'French Defense', 'caro-kann': 'Caro-Kann Defense', scandinavian: 'Scandinavian Defense',
    'italian-black': 'Italian Game', qgd: "Queen's Gambit Declined", slav: 'Slav Defense', 'kings-indian': "King's Indian Defense" };
  for (const l of lines) {
    const hit = nameForMoves(list, l.moves);
    assert.ok(hit, `${l.id}: no listed position on the line`);
    assert.ok(hit.name.startsWith(stem[l.id]) || (l.id === 'london' && hit.name.includes('London System')), `${l.id}: the line ends in "${hit.name}"`);
  }
});
await test('lines: lineKeys gives one key per ply plus the start, and every key is a 4-part key', () => {
  for (const l of lines) {
    const keys = lineKeys(l.moves);
    assert.equal(keys.length, l.moves.length + 1);
    assert.ok(keys.every((k) => k.split(' ').length === 4));
  }
});
await test('lines: every name passes the name rules, and every id the id shape', () => {
  for (const l of lines) {
    assert.equal(badName(l.name), null, l.id);
    assert.match(l.id, /^[a-z0-9-]{3,32}$/, l.id);
  }
});
await test('a bad lines file is refused: an illegal move, a wrong count, a repeated id, a bad side, a bad style, a missing flag', () => {
  const make = (fn) => { const c = structuredClone(linesData); fn(c); return c; };
  assert.throws(() => parseLines(make((c) => { c.lines[0].moves[2] = 'Nf6'; })), 'an illegal move');
  assert.throws(() => parseLines(make((c) => { c.lines.pop(); })));
  assert.throws(() => parseLines(make((c) => { c.lines.push(structuredClone(c.lines[0])); })));
  assert.throws(() => parseLines(make((c) => { c.lines[1].id = c.lines[0].id; })));
  assert.throws(() => parseLines(make((c) => { c.lines[0].side = 'green'; })));
  assert.throws(() => parseLines(make((c) => { c.lines[0].style = 'wild'; })));
  assert.throws(() => parseLines(make((c) => { delete c.lines[0].gambit; })));
  assert.throws(() => parseLines(make((c) => { c.lines[0].moves = ['e4']; })), 'too few moves');
  assert.throws(() => parseLines(make((c) => { c.lines[0].name = 'a–b'; })));
  assert.throws(() => parseLines(null));
});
await test('lines: only the King\'s Gambit line is a gambit line', () => {
  assert.deepEqual(lines.filter((l) => l.gambit).map((l) => l.id), ['kings-gambit']);
});

// ---- the engine check of the lines (recorded results) ----
await test('engine check (recorded): every line has a depth-16 result from this engine for exactly these moves', () => {
  assert.deepEqual(verifyRecorded(lines, engineName(), ALLOWED_GAMBIT_PLIES), []);
});
await test('engine check (recorded): no move loses 90 or more except King\'s Gambit 2.f4; no other move needs an approval', () => {
  const over = [];
  for (const l of lines) l.check.loss.forEach((n, i) => { if (n >= LOSS_LIMIT) over.push(`${l.id} ply ${i + 1} ${l.moves[i]} ${n}`); });
  assert.deepEqual(over, [`kings-gambit ply 3 f4 ${byId['kings-gambit'].check.loss[2]}`]);
  assert.equal(byId['kings-gambit'].moves[2], 'f4');
});
await test('engine check (recorded): the checker fails each planted case (a changed move, a big loss, another engine, a wrong depth, a missing result)', () => {
  const eng = engineName();
  const make = (fn) => { const c = structuredClone(lines.map((l) => ({ ...l, moves: [...l.moves] }))); fn(c); return c; };
  const some = (probs, text) => assert.ok(probs.some((p) => p.includes(text)), `${probs.join(' | ')} lacks "${text}"`);
  some(verifyRecorded(make((c) => { c[0].moves[5] = 'Bc5'; c[0].moves[4] = 'd6'; }), eng, ALLOWED_GAMBIT_PLIES), 'moves changed');
  some(verifyRecorded(make((c) => { c[1].check.loss[3] = 95; c[1].check.worst = 95; }), eng, ALLOWED_GAMBIT_PLIES), 'not a listed gambit move');
  some(verifyRecorded(make((c) => { c[7].check.loss[5] = 120; c[7].check.worst = 120; }), eng, ALLOWED_GAMBIT_PLIES), 'not a listed gambit move');
  some(verifyRecorded(make((c) => { c[1].gambit = true; c[1].check.loss[3] = 95; c[1].check.worst = 95; }), eng, ALLOWED_GAMBIT_PLIES), 'not a listed gambit move');
  some(verifyRecorded(lines, 'stockfish 0.0.0 lite-single', ALLOWED_GAMBIT_PLIES), 'another engine');
  some(verifyRecorded(make((c) => { c[2].check.depth = 12; }), eng, ALLOWED_GAMBIT_PLIES), 'depth 12');
  some(verifyRecorded(make((c) => { delete c[3].check; }), eng, ALLOWED_GAMBIT_PLIES), 'no recorded engine result');
  some(verifyRecorded(make((c) => { c[4].check.loss.pop(); }), eng, ALLOWED_GAMBIT_PLIES), 'do not match');
  some(verifyRecorded(make((c) => { c[5].check.worst = 1; c[5].check.loss[0] = 5; }), eng, ALLOWED_GAMBIT_PLIES), 'not the largest');
  some(verifyRecorded(make((c) => { c[6].check.loss[0] = -3; }), eng, ALLOWED_GAMBIT_PLIES), 'do not match');
  some(verifyRecorded(make((c) => { c[1].check.worstPly = c[1].check.worstPly + 1; }), eng, ALLOWED_GAMBIT_PLIES), 'worst ply');
  some(verifyRecorded(make((c) => { delete c[1].check.worstPly; }), eng, ALLOWED_GAMBIT_PLIES), 'worst ply');
  assert.equal(movesHash(['e4']), movesHash(['e4']));
  assert.notEqual(movesHash(['e4', 'e5']), movesHash(['e4', 'c5']));
});
await test('engine check: scores turn into centipawns (mate counts beyond the clamp, a cp is clamped, nothing is refused silently)', () => {
  assert.equal(scoreToCp({ cp: 35 }), 35);
  assert.equal(scoreToCp({ cp: 9000 }), 3000);
  assert.equal(scoreToCp({ cp: -9000 }), -3000);
  assert.ok(scoreToCp({ mate: 3 }) > 3000);
  assert.ok(scoreToCp({ mate: -3 }) < -3000);
  assert.ok(scoreToCp({ mate: 2 }) > scoreToCp({ mate: 5 }), 'a nearer mate is worth more');
  assert.throws(() => scoreToCp(null));
});

// ---- calibration start positions ----
await test('calibration: each of the 20 start positions and 5 held-out positions is named by the list, and by the right family', () => {
  // The family each position id belongs to: the name the list gives it must start with this.
  const family = {
    'ruy-lopez-closed': 'Ruy Lopez', 'italian-giuoco-piano': 'Italian Game', 'sicilian-najdorf': 'Sicilian Defense: Najdorf', 'sicilian-dragon': 'Sicilian Defense: Dragon',
    'french-classical': 'French Defense', 'caro-kann-classical': 'Caro-Kann Defense', 'qgd-orthodox': "Queen's Gambit Declined", qga: "Queen's Gambit Accepted",
    slav: 'Slav Defense', 'kings-indian': "King's Indian Defense", 'nimzo-indian': 'Nimzo-Indian Defense', 'english-reversed-sicilian': 'English Opening',
    scotch: 'Scotch Game', petroff: "Petrov's Defense", london: 'Queen\'s Pawn Game: London System', pirc: 'Pirc Defense', scandinavian: 'Scandinavian Defense',
    catalan: 'Catalan Opening', 'sicilian-scheveningen': 'Sicilian Defense: Scheveningen', 'four-knights': 'Four Knights Game',
    'gruenfeld-exchange': 'Gr', 'dutch-stonewall-ish': 'Dutch Defense', 'sicilian-sveshnikov': 'Sicilian Defense', 'vienna-gambit': 'Vienna Game',
    'reti-slav-setup': "King's Indian Attack",
  };
  // The positions that are exact entries in the list (the Done item says "in the list"; the other 16 are named by their latest listed position).
  const exactIds = ['dutch-stonewall-ish', 'four-knights', 'gruenfeld-exchange', 'nimzo-indian', 'qga', 'qgd-orthodox', 'ruy-lopez-closed', 'sicilian-dragon', 'sicilian-sveshnikov'];
  const sp = JSON.parse(read('calibration/start-positions.json'));
  const all = [...sp.positions, ...(sp.heldOut || [])];
  assert.equal(all.length, 25, 'the calibration file holds 20 start positions and 5 held-out positions');
  assert.deepEqual(all.map((p) => p.id).sort(), Object.keys(family).sort(), 'the family table covers every start position and nothing else');
  const exact = [];
  for (const p of all) {
    const hit = nameForMoves(list, p.moves);
    assert.ok(hit, `${p.id}: no listed position on its moves`);
    assert.ok(hit.name.startsWith(family[p.id]), `${p.id}: named "${hit.name}", expected the ${family[p.id]} family`);
    const c = new Chess();
    p.moves.forEach((m) => c.move(m));
    if (lookupOpening(list, c.fen())) exact.push(p.id);
  }
  assert.deepEqual(exact.sort(), exactIds, 'which start positions are exact entries in the list');
  console.log(`     note: all ${all.length} are named; ${exact.length} are exact entries in the list, ${all.length - exact.length} are named by their latest listed position (question for the lead on what "in the list" means)`);
});

// ---- size and the files ----
await test('size: openings.json and lines.json are well inside the 2 MB budget (recorded)', () => {
  const a = statSync(resolve(ROOT, 'site/data/openings.json')).size;
  const b = statSync(resolve(ROOT, 'site/data/lines.json')).size;
  const c = statSync(resolve(ROOT, 'site/data/openings.SOURCE.md')).size;
  console.log(`     size: openings.json ${a} bytes, lines.json ${b} bytes, openings.SOURCE.md ${c} bytes, together ${a + b + c} bytes`);
  assert.ok(a + b + c < 800 * 1024, 'together over 800 KB: lessons need the rest of the 2 MB budget');
  assert.ok(a > 100000);
});
await test('the file ends with one newline and holds no carriage return', () => {
  for (const t of [openingsText, linesText, sourceNote]) {
    assert.ok(t.endsWith('\n') && !t.endsWith('\n\n'));
    assert.equal(t.includes('\r'), false);
  }
});
await test('core/openings.js: no page access, no network, no clock', () => {
  const src = read('site/js/core/openings.js');
  for (const bad of ['document.', 'window.', 'localStorage', 'fetch(', 'XMLHttpRequest', 'WebSocket', 'sendBeacon', 'Date.now', 'new Date', 'innerHTML', 'eval(']) {
    assert.equal(src.includes(bad), false, bad);
  }
});

// ---- the engine again (only with --engine) ----
if (WITH_ENGINE) {
  await test(`engine check (live): all 16 lines at depth ${LINE_DEPTH} give the recorded losses`, async () => {
    const { startEngine } = await import('./node-engine.mjs');
    const { checkLine } = await import('./lib/line-check.mjs');
    const started = Date.now();
    const engine = await startEngine();
    try {
      for (const l of lines) {
        const r = await checkLine(engine, [...l.moves], LINE_DEPTH);
        assert.deepEqual(r.loss, l.check.loss, `${l.id}: the live losses differ from the recorded ones`);
      }
    } finally {
      engine.quit();
    }
    console.log(`     engine check took ${((Date.now() - started) / 1000).toFixed(0)} s`);
  });
}

console.log('\n' + passed + ' passed, ' + failed.length + ' failed');
if (failed.length) {
  console.log('Failed: ' + failed.join('; '));
  process.exit(1);
}
process.exit(0);
