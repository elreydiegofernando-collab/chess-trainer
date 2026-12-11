// Seed page for the phone upgrade check (PLAN 3.4, 5.3; security review P-H1).
// It puts MADE-UP old (v1) data into a phone's storage so the upgrade can be
// tried, and takes it out again. Never deployed: the deploy uploads site/ only.
//
// Self-contained on purpose: it is served from a sibling path outside the app's
// worker scope, so it imports nothing and loads nothing from site/.
//
// Guards (each has a Node test in scripts/test-seed.mjs):
//   1. refuses to run on any host ending in the public-pages suffix, or with no host;
//   2. writes v1 only when no v1 exists (it never touches the coach fold flag);
//   3. "Remove seed" deletes v1 only when it matches the seed byte for byte;
//   4. "Read back" shows the length and a hash, never the content.
// Page rules: no inline script or style, text set with textContent only.

const V1_KEY = 'chessTrainer.v1';
const BLOCKED_SUFFIX = 'github.io';

// The made-up v1 string (a copy of test/fixtures/v1-full.json; a test keeps them equal).
const SEED_V1 = "{\"learned\":{\"piece-safety/what-hanging-means\":true,\"tactics-1/pins\":true},\"srs\":{\"concept:piece-safety/what-hanging-means\":{\"box\":2,\"due\":1770086400000,\"last\":1770000000000,\"seen\":1,\"correct\":0},\"concept:tactics-1/pins\":{\"box\":3,\"due\":1770172800000,\"last\":1770000001000,\"seen\":2,\"correct\":1},\"spz:backrank-1\":{\"box\":1,\"due\":1770259200000,\"last\":1770000002000,\"seen\":3,\"correct\":2},\"spz:backrank-2\":{\"box\":2,\"due\":1770345600000,\"last\":1770000003000,\"seen\":4,\"correct\":3},\"spz:kq-mate-1\":{\"box\":3,\"due\":1770432000000,\"last\":1770000004000,\"seen\":5,\"correct\":4},\"spz:kq-mate-2\":{\"box\":4,\"due\":1770518400000,\"last\":1770000005000,\"seen\":6,\"correct\":0},\"spz:kr-mate-1\":{\"box\":1,\"due\":1770604800000,\"last\":1770000006000,\"seen\":7,\"correct\":1},\"spz:win-queen\":{\"box\":2,\"due\":1770691200000,\"last\":1770000007000,\"seen\":8,\"correct\":2},\"ppz:gml4kasqo0\":{\"box\":1,\"due\":1770432000000,\"last\":1770000004000,\"seen\":5,\"correct\":4},\"ppz:gml4katig1\":{\"box\":2,\"due\":1770518400000,\"last\":1770000005000,\"seen\":6,\"correct\":0},\"ppz:gml4kaua82\":{\"box\":3,\"due\":1770604800000,\"last\":1770000006000,\"seen\":7,\"correct\":1},\"ppz:goldq1abc3\":{\"box\":4,\"due\":1770691200000,\"last\":1770000007000,\"seen\":8,\"correct\":2}},\"puzzles\":[{\"id\":\"gml4kasqo0\",\"theme\":\"From your game\",\"level\":0,\"side\":\"w\",\"goal\":\"best\",\"fen\":\"6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1\",\"solution\":\"a1a8\",\"prompt\":\"White to move. Find the best move.\",\"idea\":\"From your game: you played Nf3?. This lets the other side win material. Stronger was Bc4. Sample idea text number 0 for the made-up fixture.\"},{\"id\":\"gml4katig1\",\"theme\":\"From your game\",\"level\":0,\"side\":\"w\",\"goal\":\"best\",\"fen\":\"r4rk1/ppp2ppp/8/3q4/8/2N5/PPP2PPP/R4RK1 w - - 0 1\",\"solution\":\"c3d5\",\"prompt\":\"White to move. Find the best move.\",\"idea\":\"From your game: you played Nf3?. This lets the other side win material. Stronger was Bc4. Sample idea text number 1 for the made-up fixture.\"},{\"id\":\"gml4kaua82\",\"theme\":\"From your game\",\"level\":0,\"side\":\"w\",\"goal\":\"best\",\"fen\":\"8/8/4k3/8/5K2/2P5/8/8 w - - 0 40\",\"solution\":\"f4g3\",\"prompt\":\"White to move. Find the best move.\",\"idea\":\"From your game: you played Nf3?. This lets the other side win material. Stronger was Bc4. Sample idea text number 2 for the made-up fixture.\"},{\"id\":\"goldq1abc3\",\"theme\":\"From your game\",\"level\":0,\"side\":\"w\",\"goal\":\"best\",\"fen\":\"rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1\",\"solution\":\"d2d4\",\"prompt\":\"White to move \\u2014 find the best move.\",\"idea\":\"From your game: you played Nf3?. Stronger was d4.\"}],\"stats\":{\"reviews\":12,\"correct\":9},\"tips\":{\"n\":7},\"mistakes\":[{\"t\":\"hang\",\"c\":\"Hanging a Piece (One-Move Blunder)\",\"g\":\"ml4kasqoab0\",\"p\":5,\"at\":1770000000000},{\"t\":\"threat\",\"c\":\"Missing the Opponent's Immediate Threat\",\"g\":\"ml4kayunab1\",\"p\":6,\"at\":1770000060000},{\"t\":\"exchange\",\"c\":\"Losing Material in a Simple Exchange (Miscounting Captures)\",\"g\":\"ml4kb4ymab2\",\"p\":7,\"at\":1770000120000},{\"t\":\"trade\",\"c\":\"Losing Material in a Simple Exchange (Miscounting Captures)\",\"g\":\"ml4kbb2lab3\",\"p\":8,\"at\":1770000180000},{\"t\":\"fork\",\"c\":\"Falling for Basic Tactics (Forks, Pins, Skewers, Discovered Attacks)\",\"g\":\"ml4kbh6kab4\",\"p\":9,\"at\":1770000240000},{\"t\":\"pin\",\"c\":\"Falling for Basic Tactics (Forks, Pins, Skewers, Discovered Attacks)\",\"g\":\"ml4kbnajab5\",\"p\":10,\"at\":1770000300000},{\"t\":\"skewer\",\"c\":\"Falling for Basic Tactics (Forks, Pins, Skewers, Discovered Attacks)\",\"g\":\"ml4kbteiab6\",\"p\":11,\"at\":1770000360000},{\"t\":\"discovered\",\"c\":\"Falling for Basic Tactics (Forks, Pins, Skewers, Discovered Attacks)\",\"g\":\"ml4kbzihab7\",\"p\":12,\"at\":1770000420000},{\"t\":\"removeDefender\",\"c\":\"Allowing or Missing Double Attacks and Loose-Piece Tactics\",\"g\":\"ml4kc5mgab8\",\"p\":13,\"at\":1770000480000},{\"t\":\"allowMate\",\"c\":\"Failing to Recognize Checkmate Threats (Back-Rank, Smothered, etc.)\",\"g\":\"ml4kcbqfab9\",\"p\":14,\"at\":1770000540000},{\"t\":\"backRank\",\"c\":\"Failing to Recognize Checkmate Threats (Back-Rank, Smothered, etc.)\",\"g\":\"ml4kchueab0\",\"p\":15,\"at\":1770000600000},{\"t\":\"mateThreat\",\"c\":\"Missing the Opponent's Immediate Threat\",\"g\":\"ml4kcnydab1\",\"p\":16,\"at\":1770000660000},{\"t\":\"missedMate\",\"c\":\"Failing to Recognize Checkmate Threats (Back-Rank, Smothered, etc.)\",\"g\":\"ml4kcu2cab2\",\"p\":17,\"at\":1770000720000},{\"t\":\"missedFree\",\"c\":\"Allowing or Missing Double Attacks and Loose-Piece Tactics\",\"g\":\"ml4kd06bab3\",\"p\":18,\"at\":1770000780000},{\"t\":\"missedFork\",\"c\":\"Allowing or Missing Double Attacks and Loose-Piece Tactics\",\"g\":\"ml4kd6aaab4\",\"p\":19,\"at\":1770000840000},{\"t\":\"missedPin\",\"c\":\"Falling for Basic Tactics (Forks, Pins, Skewers, Discovered Attacks)\",\"g\":\"ml4kdce9ab5\",\"p\":20,\"at\":1770000900000},{\"t\":\"missedSkewer\",\"c\":\"Falling for Basic Tactics (Forks, Pins, Skewers, Discovered Attacks)\",\"g\":\"ml4kdii8ab6\",\"p\":21,\"at\":1770000960000},{\"t\":\"missedDiscovered\",\"c\":\"Falling for Basic Tactics (Forks, Pins, Skewers, Discovered Attacks)\",\"g\":\"ml4kdom7ab7\",\"p\":22,\"at\":1770001020000},{\"t\":\"missedRemove\",\"c\":\"Allowing or Missing Double Attacks and Loose-Piece Tactics\",\"g\":\"ml4kduq6ab8\",\"p\":23,\"at\":1770001080000},{\"t\":\"missedExchange\",\"c\":\"Losing Material in a Simple Exchange (Miscounting Captures)\",\"g\":\"ml4ke0u5ab9\",\"p\":24,\"at\":1770001140000},{\"t\":\"stalemate\",\"c\":\"Endgame Technique Errors (Conversion and Defense)\",\"g\":\"ml4ke6y4ab0\",\"p\":25,\"at\":1770001200000},{\"t\":\"earlyQueen\",\"c\":\"Neglecting Development in the Opening\",\"g\":\"ml4ked23ab1\",\"p\":26,\"at\":1770001260000},{\"t\":\"twice\",\"c\":\"Neglecting Development in the Opening\",\"g\":\"ml4kej62ab2\",\"p\":27,\"at\":1770001320000},{\"t\":\"undeveloped\",\"c\":\"Neglecting Development in the Opening\",\"g\":\"ml4kepa1ab3\",\"p\":28,\"at\":1770001380000},{\"t\":\"center\",\"c\":\"Neglecting Development in the Opening\",\"g\":\"ml4keve0ab4\",\"p\":29,\"at\":1770001440000},{\"t\":\"castleLost\",\"c\":\"Delaying Castling / King-Safety Neglect\",\"g\":\"ml4kf1hzab5\",\"p\":30,\"at\":1770001500000},{\"t\":\"kingCenter\",\"c\":\"Delaying Castling / King-Safety Neglect\",\"g\":\"ml4kf7lyab6\",\"p\":31,\"at\":1770001560000},{\"t\":\"shield\",\"c\":\"Weakening the King's Pawn Shield\",\"g\":\"ml4kfdpxab7\",\"p\":32,\"at\":1770001620000},{\"t\":\"passer\",\"c\":\"Endgame Technique Errors (Conversion and Defense)\",\"g\":\"ml4kfjtwab8\",\"p\":33,\"at\":1770001680000},{\"t\":\"passerAllowed\",\"c\":\"Endgame Technique Errors (Conversion and Defense)\",\"g\":\"ml4kfpxvab9\",\"p\":34,\"at\":1770001740000},{\"t\":\"activeKing\",\"c\":\"Mishandling Opposition, Zugzwang, and King Activity in Pawn Endings\",\"g\":\"ml4kfw1uab0\",\"p\":35,\"at\":1770001800000},{\"t\":\"opposition\",\"c\":\"Mishandling Opposition, Zugzwang, and King Activity in Pawn Endings\",\"g\":\"ml4kg25tab1\",\"p\":36,\"at\":1770001860000},{\"t\":\"madeUpUnknownTag\",\"c\":\"Made Up Category\",\"g\":\"zzzz1234\",\"p\":9,\"at\":1770000000005}]}";

// Same change-detection hash as site/js/core/schema.js (a test keeps them equal).
function hashString(str) {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507);
  h1 ^= Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507);
  h2 ^= Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  const n = 4294967296 * (2097151 & h2) + (h1 >>> 0);
  return str.length + '-' + n.toString(16).padStart(14, '0');
}

function hostRefused(hostname) {
  const h = String(hostname || '').toLowerCase().replace(/\.+$/, '');
  if (!h) return 'No host name, so this page will not run.';
  if (h.endsWith(BLOCKED_SUFFIX)) return 'This page never runs on a public pages host.';
  return null;
}

function seed(store, hostname) {
  const refused = hostRefused(hostname);
  if (refused) return { ok: false, text: refused };
  try {
    if (store.getItem(V1_KEY) !== null) return { ok: false, text: 'Old data already exists here. Nothing was written.' };
    store.setItem(V1_KEY, SEED_V1);
  } catch (_) {
    return { ok: false, text: 'Storage refused the write, so nothing was written.' };
  }
  return { ok: true, text: 'Seed written.' };
}

function removeSeed(store, hostname) {
  const refused = hostRefused(hostname);
  if (refused) return { ok: false, text: refused };
  try {
    if (store.getItem(V1_KEY) !== SEED_V1) return { ok: false, text: 'The old data here is not the seed. Nothing was removed.' };
    store.removeItem(V1_KEY);
  } catch (_) {
    return { ok: false, text: 'Storage refused the change, so nothing was removed.' };
  }
  return { ok: true, text: 'Seed removed.' };
}

function readBack(store, hostname) {
  const refused = hostRefused(hostname);
  if (refused) return { ok: false, text: refused };
  try {
    const v1 = store.getItem(V1_KEY);
    if (v1 === null) return { ok: true, text: 'No old data here.' };
    return { ok: true, text: 'Old data: length ' + v1.length + ', hash ' + hashString(v1) + (v1 === SEED_V1 ? ', same as the seed.' : ', not the seed.') };
  } catch (_) {
    return { ok: false, text: 'Storage could not be read.' };
  }
}

export { SEED_V1, V1_KEY, hashString, hostRefused, seed, removeSeed, readBack };

// In a page only. In Node `document` does not exist, so importing this file is safe.
if (typeof document !== 'undefined') {
  const out = document.getElementById('out');
  const host = document.location.hostname;
  const say = (r) => { out.textContent = r.text; };
  const wire = (id, fn) => {
    document.getElementById(id).addEventListener('click', () => {
      try { say(fn(window.localStorage, host)); } catch (_) { say({ text: 'Storage is not available.' }); }
    });
  };
  const refused = hostRefused(host);
  if (refused) {
    out.textContent = refused;
    for (const id of ['seed', 'remove', 'read']) document.getElementById(id).disabled = true;
  } else {
    wire('seed', seed);
    wire('remove', removeSeed);
    wire('read', readBack);
  }
}
