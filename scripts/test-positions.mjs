// Asks Stockfish about positions while writing lessons: node scripts/test-positions.mjs "<fen>" ["<fen>" ...]
import { startEngine } from './node-engine.mjs';
const E = await startEngine(); for (const fen of process.argv.slice(2)) { const l = await E.analyze(fen, { depth: 18, multipv: 5 }); console.log(fen); for (const x of l) console.log('   ', x.score.mate != null ? `#${x.score.mate}` : x.score.cp, x.pv.slice(0, 9).join(' ')); } E.quit(); process.exit(0);
