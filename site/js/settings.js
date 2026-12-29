// The saved game settings, merged for storage. Pure, so a test can run it.
// Practice forces the opponent and side, and no engine forces pass and play
// and turns Coach off. Those forced values are not the person's choice, so
// the saved mode, side and Coach are kept instead of being overwritten.
export function mergeSettings(old, cur) {
  if (!old || typeof old !== 'object') old = {};
  const next = { diff: cur.diff, cct: cur.cct };
  if (!cur.practice && cur.hasEngine) {
    next.mode = cur.mode;
    next.side = cur.side;
  } else {
    if (old.mode !== undefined) next.mode = old.mode;
    if (old.side !== undefined) next.side = old.side;
  }
  // Coach is the person's own choice in practice, but with no engine the box
  // is disabled and always off, so keep the saved value there.
  if (cur.hasEngine) next.coach = cur.coach;
  else if (old.coach !== undefined) next.coach = old.coach;
  if (cur.clock !== undefined) next.clock = cur.clock;
  if (cur.v !== undefined) next.v = cur.v;
  return next;
}
