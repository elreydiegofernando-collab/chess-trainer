// A small seeded random source. The same seed always gives the same numbers,
// so a bot that is given hash(gameSeed, ply) repeats its choice when a saved
// game is resumed. Not for anything that needs secrecy.

// A 32-bit hash (FNV-1a) of the game seed and the ply, as an unsigned integer.
export function hash(gameSeed, ply) {
  const s = String(gameSeed) + ':' + String(ply);
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  // A final mix so that near seeds (ply 7, ply 8) do not start alike.
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

// Returns a function that gives numbers in [0, 1) (mulberry32).
export function seeded(n) {
  let a = n >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// The source a bot uses for one move.
export function rngFor(gameSeed, ply) {
  return seeded(hash(gameSeed, ply));
}

// Picks an index by weight (weights >= 0). Falls back to the first index
// when every weight is 0. One draw from `rng` every time.
export function pickWeighted(weights, rng) {
  let total = 0;
  for (const w of weights) total += w > 0 ? w : 0;
  const r = rng();
  if (!(total > 0)) return 0;
  let x = r * total;
  let last = 0;
  for (let i = 0; i < weights.length; i++) {
    const w = weights[i] > 0 ? weights[i] : 0;
    if (w > 0) last = i;
    if (x < w) return i;
    x -= w;
  }
  return last; // rounding left a sliver: the last index that has weight
}
