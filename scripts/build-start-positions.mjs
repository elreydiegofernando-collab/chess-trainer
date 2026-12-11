// Builds calibration/start-positions.json: 20 start positions (plus 5 held out) that are
// 6 to 8 moves deep (12 to 16 plies) in well-known main lines. Every line is played out
// with chess.js (an illegal move stops the build) and each position is checked with the
// engine at depth 12: it must be roughly level (within 120 centipawns) and not over.
//   node scripts/build-start-positions.mjs          writes the file
//   node scripts/build-start-positions.mjs --check  only checks the file on disk against these lines
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { Chess } from '../site/vendor/chess.js';
import { openEngine } from './lib/match.mjs';

const LINES = [
  ['ruy-lopez-closed', 'Ruy Lopez, Closed', '1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7 6. Re1 b5 7. Bb3 d6 8. c3 O-O'],
  ['italian-giuoco-piano', 'Italian Game, Giuoco Piano', '1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. c3 Nf6 5. d3 d6 6. O-O O-O 7. Re1 a6'],
  ['sicilian-najdorf', 'Sicilian, Najdorf', '1. e4 c5 2. Nf3 d6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 a6 6. Be3 e5 7. Nb3 Be6 8. f3 Be7'],
  ['sicilian-dragon', 'Sicilian, Dragon', '1. e4 c5 2. Nf3 d6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 g6 6. Be3 Bg7 7. f3 O-O 8. Qd2 Nc6'],
  ['french-classical', 'French, Classical', '1. e4 e6 2. d4 d5 3. Nc3 Nf6 4. Bg5 Be7 5. e5 Nfd7 6. Bxe7 Qxe7 7. f4 O-O 8. Nf3 c5'],
  ['caro-kann-classical', 'Caro-Kann, Classical', '1. e4 c6 2. d4 d5 3. Nc3 dxe4 4. Nxe4 Bf5 5. Ng3 Bg6 6. h4 h6 7. Nf3 Nd7 8. h5 Bh7'],
  ['qgd-orthodox', "Queen's Gambit Declined", '1. d4 d5 2. c4 e6 3. Nc3 Nf6 4. Bg5 Be7 5. e3 O-O 6. Nf3 h6 7. Bh4 b6'],
  ['qga', "Queen's Gambit Accepted", '1. d4 d5 2. c4 dxc4 3. Nf3 Nf6 4. e3 e6 5. Bxc4 c5 6. O-O a6 7. Qe2 b5 8. Bb3 Bb7'],
  ['slav', 'Slav Defense', '1. d4 d5 2. c4 c6 3. Nf3 Nf6 4. Nc3 dxc4 5. a4 Bf5 6. e3 e6 7. Bxc4 Bb4 8. O-O Nbd7'],
  ['kings-indian', "King's Indian, Classical", '1. d4 Nf6 2. c4 g6 3. Nc3 Bg7 4. e4 d6 5. Nf3 O-O 6. Be2 e5 7. O-O Nc6 8. d5 Ne7'],
  ['nimzo-indian', 'Nimzo-Indian, Rubinstein', '1. d4 Nf6 2. c4 e6 3. Nc3 Bb4 4. e3 O-O 5. Bd3 d5 6. Nf3 c5 7. O-O Nc6'],
  ['english-reversed-sicilian', 'English, Four Knights', '1. c4 e5 2. Nc3 Nf6 3. Nf3 Nc6 4. g3 d5 5. cxd5 Nxd5 6. Bg2 Nb6 7. O-O Be7'],
  ['scotch', 'Scotch Game', '1. e4 e5 2. Nf3 Nc6 3. d4 exd4 4. Nxd4 Nf6 5. Nxc6 bxc6 6. e5 Qe7 7. Qe2 Nd5 8. c4 Ba6'],
  ['petroff', 'Petroff Defense', '1. e4 e5 2. Nf3 Nf6 3. Nxe5 d6 4. Nf3 Nxe4 5. d4 d5 6. Bd3 Nc6 7. O-O Be7 8. c4 Nb4'],
  ['london', 'London System', '1. d4 d5 2. Bf4 Nf6 3. e3 c5 4. c3 Nc6 5. Nd2 e6 6. Ngf3 Bd6 7. Bg3 O-O'],
  ['pirc', 'Pirc Defense, Classical', '1. e4 d6 2. d4 Nf6 3. Nc3 g6 4. Nf3 Bg7 5. Be2 O-O 6. O-O c6 7. a4 Nbd7'],
  ['scandinavian', 'Scandinavian Defense', '1. e4 d5 2. exd5 Qxd5 3. Nc3 Qa5 4. d4 Nf6 5. Nf3 c6 6. Bc4 Bf5 7. Bd2 e6'],
  ['catalan', 'Catalan Opening', '1. d4 Nf6 2. c4 e6 3. g3 d5 4. Bg2 Be7 5. Nf3 O-O 6. O-O dxc4 7. Qc2 a6'],
  ['sicilian-scheveningen', 'Sicilian, Scheveningen', '1. e4 c5 2. Nf3 e6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 d6 6. Be2 Be7 7. O-O O-O 8. f4 Nc6'],
  ['four-knights', 'Four Knights, Spanish', '1. e4 e5 2. Nf3 Nc6 3. Nc3 Nf6 4. Bb5 Bb4 5. O-O O-O 6. d3 d6 7. Bg5 Bxc3 8. bxc3 Qe7'],
];
const HELD_OUT = [
  ['gruenfeld-exchange', 'Gruenfeld, Exchange', '1. d4 Nf6 2. c4 g6 3. Nc3 d5 4. cxd5 Nxd5 5. e4 Nxc3 6. bxc3 Bg7 7. Nf3 c5'],
  ['dutch-stonewall-ish', 'Dutch Defense', '1. d4 f5 2. g3 Nf6 3. Bg2 e6 4. Nf3 Be7 5. O-O O-O 6. c4 d6 7. Nc3 Qe8'],
  ['sicilian-sveshnikov', 'Sicilian, Sveshnikov', '1. e4 c5 2. Nf3 Nc6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 e5 6. Ndb5 d6 7. Bg5 a6 8. Na3 b5'],
  ['vienna-gambit', 'Vienna Game, Gambit', '1. e4 e5 2. Nc3 Nf6 3. f4 d5 4. fxe5 Nxe4 5. Nf3 Be7 6. d4 O-O 7. Bd3 f5'],
  ['reti-slav-setup', 'Reti Opening', '1. Nf3 d5 2. g3 Nf6 3. Bg2 c6 4. O-O Bg4 5. d3 Nbd7 6. Nbd2 e6 7. h3 Bh5'],
];

const MAX_ABS_CP = 120;

export function sansOf(text) {
  return text.replace(/\d+\.\s*/g, '').split(/\s+/).filter(Boolean);
}

export function build(lines, prefix) {
  return lines.map(([id, name, text], i) => {
    const c = new Chess();
    const moves = sansOf(text);
    for (const m of moves) c.move(m); // throws on an illegal move
    if (c.isGameOver()) throw new Error(id + ' is over');
    return { id, name, seed: prefix + String(i + 1).padStart(2, '0'), plies: moves.length, moves, fen: c.fen() };
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const positions = build(LINES, 'sp');
  const heldOut = build(HELD_OUT, 'ho');
  for (const p of [...positions, ...heldOut]) {
    if (p.plies < 12 || p.plies > 16) throw new Error(p.id + ' is ' + p.plies + ' plies deep, wanted 12 to 16');
  }
  const fens = new Set([...positions, ...heldOut].map((p) => p.fen));
  if (fens.size !== 25) throw new Error('two positions are the same');
  const out = new URL('../calibration/start-positions.json', import.meta.url);
  if (process.argv.includes('--check')) {
    const disk = JSON.parse(readFileSync(out, 'utf8'));
    const same = JSON.stringify(disk.positions.map((p) => p.fen)) === JSON.stringify(positions.map((p) => p.fen)) && JSON.stringify(disk.heldOut.map((p) => p.fen)) === JSON.stringify(heldOut.map((p) => p.fen));
    console.log(same ? 'start-positions.json matches the lines' : 'MISMATCH');
    process.exit(same ? 0 : 1);
  }
  const rig = openEngine();
  try {
    for (const p of [...positions, ...heldOut]) {
      const r = await rig.engine.search(p.fen, { depth: 12, multipv: 1 });
      const cp = r.score && r.score.cp !== undefined ? (new Chess(p.fen).turn() === 'w' ? r.score.cp : -r.score.cp) : null;
      if (cp === null || Math.abs(cp) > MAX_ABS_CP) throw new Error(p.id + ' is not level: ' + cp);
      p.evalWhiteCp = cp;
    }
  } finally {
    rig.close();
  }
  mkdirSync(new URL('../calibration/', import.meta.url), { recursive: true });
  const doc = {
    version: 1,
    note: 'Start positions for calibration (T04, T05). Each is 6 to 8 moves per side deep in a main line, played out with chess.js and level at depth 12 (within 120 centipawns, white view in evalWhiteCp). Both colors are played from each. The held-out five are reported apart and never used to tune. Seeds are fixed.',
    positions,
    heldOut,
  };
  writeFileSync(out, JSON.stringify(doc, null, 2) + '\n');
  console.log('wrote ' + positions.length + ' positions and ' + heldOut.length + ' held out');
  process.exit(0);
}
