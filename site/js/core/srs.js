// The review schedule (PRD 6.6; PLAN T10). Pure code: the time is passed in, never read here.
// "Due" means the start of the due day in his LOCAL time, so a drill done at 9 PM comes back
// the next morning. The ladder is in days: 1, 3, 7, 16, 35, 90, 180 after each correct answer;
// a miss goes back to 1 day. Box 0 is brand new (due at once). Items are { box, due, last, seen, correct }
// (T07's SRS_ITEM shape); no function here changes its input.

export const LADDER = Object.freeze([1, 3, 7, 16, 35, 90, 180]);
export const MAX_BOX = LADDER.length; // box n waits LADDER[n - 1] days

const needTime = (t) => {
  if (typeof t !== 'number' || !Number.isFinite(t)) throw new Error('srs: the time must be a number');
};

// Midnight at the start of the local day that holds `t`, plus `days` local days.
// Calendar arithmetic, not 24-hour steps, so a daylight-saving change does not move it.
export function startOfLocalDay(t, days = 0) {
  needTime(t);
  const d = new Date(t);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + days, 0, 0, 0, 0).getTime();
}

export function newItem(now) {
  needTime(now);
  return { box: 0, due: now, last: 0, seen: 0, correct: 0 };
}

export function isDue(item, now) {
  needTime(now);
  return !item || item.due == null || item.due <= now;
}

// Record one answer. Returns a NEW item; the one passed in is never changed (today's js/srs.js
// grade() changes it in place, so a caller must store the result). Caller pattern:
//   s.srs[key] = nextItem(s.srs[key] || null, correct, now)
export function nextItem(item, correct, now) {
  needTime(now);
  const base = item || newItem(now);
  const box = correct ? Math.min((base.box || 0) + 1, MAX_BOX) : 1;
  return {
    box,
    due: startOfLocalDay(now, LADDER[box - 1]),
    last: now,
    seen: (base.seen || 0) + 1,
    correct: (base.correct || 0) + (correct ? 1 : 0),
  };
}

// Count due items in a { key: item } map.
export function dueCount(items, now) {
  let n = 0;
  for (const k of Object.keys(items || {})) if (isDue(items[k], now)) n++;
  return n;
}
