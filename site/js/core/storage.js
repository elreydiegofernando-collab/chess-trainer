// Storage v2: the namespace, validated reads, loud writes, the size cap
// (PLAN 2.4, PRD 7.0). No page access: the browser's storage object is handed
// in as `backend`, so every rule runs in Node against an in-memory copy.
//
// The only foreign keys this module knows are today's two (V1_KEY, WHY_KEY),
// and it can only READ V1_KEY (readV1Raw). Nothing here can write or delete
// anything outside the namespace, and nothing calls clear().
//
// Newer data: once `v2.meta.format` is a whole number above FORMAT, this version
// reads nothing as its own and changes nothing (every read says 'newer', every
// write, remove and erase is refused), so a rollback never overwrites newer data.
import {
  KEYS, JSON_KEYS, PROTECTED_KEYS, validateKey, validateCorrupt, FORMAT, DAY_MS,
} from './schema.js';

export const V1_KEY = 'chessTrainer.v1';
export const WHY_KEY = 'chessTrainer.whyFolded';
export const SIZE_CAP = 1500000; // bytes, all the app's keys together (PROPOSED in 2.4)
export const CORRUPT_CAP = 64 * 1024; // bytes, the v2.corrupt slot (PROPOSED)
export const MAX_FORMAT = 1000; // a `format` outside 1 to this is invalid, not "newer"
// A read allows stamps this far ahead of the clock (a phone clock set wrong must
// not make saved progress look gone). Restore uses the stricter one day.
export const READ_FUTURE_SLACK_MS = 400 * DAY_MS;

// 'chessTrainer:' + first path segment + ':'. The segment is the app folder, so
// /chess-trainer/ gives chess-trainer and the localhost root gives local. Only
// the path is used: the same path on any host gives the same namespace (the
// browser keeps each host's storage apart, so the host never needs to be in it).
export function namespaceFor(pathname) {
  const p = typeof pathname === 'string' ? pathname : '/';
  const parts = p.split('/');
  const seg = parts[1] || '';
  const hasMore = parts.length > 2; // something follows the segment
  let name = 'local';
  if (seg && (hasMore || !seg.includes('.'))) name = /^[A-Za-z0-9._-]{1,64}$/.test(seg) ? seg : 'other';
  return 'chessTrainer:' + name + ':';
}

// Storage may count UTF-16 code units (2 bytes each) on some browsers, so the
// size cap counts that way: the conservative reading.
const bytesOf = (s) => s.length * 2;

export function createStorage({ backend, pathname, now = Date.now, onEvent = () => {} }) {
  const NS = namespaceFor(pathname);
  const ctx = () => ({ now: now(), futureSlackMs: READ_FUTURE_SLACK_MS });
  const emit = (ev) => { try { onEvent(ev); } catch (_) { /* a listener must not break storage */ } };
  const known = (name) => KEYS.includes(name);
  let newerCache = { raw: null, newer: false };

  function get(name) {
    return backend.getItem(NS + name);
  }

  // True when the saved `v2` was made by a newer version. Cached on the raw text.
  function isNewer() {
    let raw;
    try { raw = get('v2'); } catch (_) { return false; }
    if (raw === null) return false;
    if (raw === newerCache.raw) return newerCache.newer;
    let newer = false;
    try {
      const f = JSON.parse(raw)?.meta?.format;
      newer = Number.isInteger(f) && f > FORMAT && f <= MAX_FORMAT;
    } catch (_) { newer = false; }
    newerCache = { raw, newer };
    return newer;
  }

  // Every key in the backend that starts with NS, collected first (never delete while walking).
  function nsKeys() {
    const out = [];
    const n = Math.min(backend.length, 100000);
    for (let i = 0; i < n; i++) {
      const k = backend.key(i);
      if (typeof k === 'string' && k.startsWith(NS)) out.push(k);
    }
    return out;
  }

  // What counts toward the cap: every key in the namespace except `skipName` and
  // the raw v1 copy (a copy of data he already had; counting it could lock a big
  // v1 out of saving anything).
  function usedBytes(skipName) {
    let total = 0;
    for (const k of nsKeys()) {
      if (skipName && k === NS + skipName) continue;
      if (k === NS + 'v2.v1copy') continue;
      total += bytesOf(backend.getItem(k) || '');
    }
    return total;
  }

  function failReason(e) {
    const full = e && (e.name === 'QuotaExceededError' || e.code === 22 || e.code === 1014);
    return full ? 'full' : 'blocked';
  }

  // The one place a write happens. Always inside the namespace, never throws.
  // `skipCap` is for the small slots with their own limit (v2.corrupt, v2.v1copy).
  function put(name, text, skipCap) {
    if (!known(name)) throw new TypeError('unknown storage key');
    try {
      if (isNewer()) {
        emit({ type: 'saveFailed', key: name, reason: 'newer' });
        return { ok: false, reason: 'newer' };
      }
      if (!skipCap && usedBytes(name) + bytesOf(text) > SIZE_CAP) {
        emit({ type: 'saveFailed', key: name, reason: 'cap' });
        return { ok: false, reason: 'cap' };
      }
      backend.setItem(NS + name, text);
      return { ok: true };
    } catch (e) {
      const reason = failReason(e);
      emit({ type: 'saveFailed', key: name, reason });
      return { ok: false, reason };
    }
  }

  // Keep a value that failed a check, only when the slot is empty (never overwrite).
  function quarantine(from, raw, rule) {
    try {
      if (get('v2.corrupt') !== null) return false;
      const env = { from, at: now(), rule, truncated: false, raw };
      if (bytesOf(JSON.stringify(env)) > CORRUPT_CAP) {
        env.truncated = true;
        let cut = Math.max(0, CORRUPT_CAP / 2 - 500);
        env.raw = raw.slice(0, cut);
        while (bytesOf(JSON.stringify(env)) > CORRUPT_CAP && cut > 0) {
          cut = Math.floor(cut * 0.9);
          env.raw = raw.slice(0, cut);
        }
      }
      // The slot has its own cap and counts toward the total for every other key.
      // It skips the total check for its own write so a huge bad value can still be kept.
      return put('v2.corrupt', JSON.stringify(env), true).ok;
    } catch (_) {
      return false;
    }
  }

  const refuseNewer = (key) => {
    emit({ type: 'saveFailed', key, reason: 'newer' });
    return { ok: false, reason: 'newer' };
  };

  return {
    ns: NS,

    // Today's v1 string, read only. null when absent.
    readV1Raw() {
      return backend.getItem(V1_KEY);
    },

    exists(name) {
      try { return known(name) && get(name) !== null; } catch (_) { return false; }
    },

    // { status: 'ok', value } | 'missing' | 'corrupt' (with rule) | 'newer' | 'blocked'
    read(name) {
      if (!JSON_KEYS.includes(name)) throw new TypeError('not a JSON key');
      let raw;
      try { raw = get(name); } catch (_) { return { status: 'blocked' }; }
      if (isNewer()) return { status: 'newer' };
      if (raw === null) return { status: 'missing' };
      if (raw.length * 2 > SIZE_CAP) {
        quarantine(name, raw, 'tooBig');
        return { status: 'corrupt', rule: 'tooBig' };
      }
      let parsed;
      try { parsed = JSON.parse(raw); } catch (_) {
        quarantine(name, raw, 'notJson');
        return { status: 'corrupt', rule: 'notJson' };
      }
      const r = validateKey(name, parsed, ctx());
      if (!r.ok) {
        quarantine(name, raw, r.rule);
        return { status: 'corrupt', rule: r.rule, path: r.path };
      }
      return { status: 'ok', value: r.value };
    },

    // Checks the value first (a refusal here is a bug in the app), then writes the
    // cleaned copy. { ok: true } or { ok: false, reason }; a failure raises onEvent.
    write(name, value) {
      if (!JSON_KEYS.includes(name)) throw new TypeError('not a JSON key');
      if (isNewer()) return refuseNewer(name);
      const r = validateKey(name, value, { now: now(), futureSlackMs: READ_FUTURE_SLACK_MS });
      if (!r.ok) {
        emit({ type: 'saveFailed', key: name, reason: 'invalid', rule: r.rule });
        return { ok: false, reason: 'invalid', rule: r.rule };
      }
      return put(name, JSON.stringify(r.value));
    },

    // The raw v1 copy (text, not JSON). Written before the upgrade; not counted in the cap.
    saveV1Copy(raw) {
      if (typeof raw !== 'string') throw new TypeError('raw string needed');
      return put('v2.v1copy', raw, true);
    },
    // { status: 'ok', value } | 'missing' | 'newer' | 'blocked'
    readV1Copy() {
      let raw;
      try { raw = get('v2.v1copy'); } catch (_) { return { status: 'blocked' }; }
      if (isNewer()) return { status: 'newer' };
      return raw === null ? { status: 'missing' } : { status: 'ok', value: raw };
    },

    // The kept bad value, for Restore help. Never rendered by the app.
    readCorrupt() {
      let raw;
      try { raw = get('v2.corrupt'); } catch (_) { return { status: 'blocked' }; }
      if (isNewer()) return { status: 'newer' };
      if (raw === null) return { status: 'missing' };
      try {
        const r = validateCorrupt(JSON.parse(raw), ctx());
        if (r.ok) return { status: 'ok', value: r.value };
      } catch (_) { /* fall through */ }
      return { status: 'holds' }; // something is there; it is never overwritten
    },

    remove(name) {
      if (!known(name)) throw new TypeError('unknown storage key');
      if (isNewer()) return refuseNewer(name);
      try { backend.removeItem(NS + name); return { ok: true }; } catch (_) { return { ok: false, reason: 'blocked' }; }
    },

    // "Start fresh": everything in the namespace except the three protected keys.
    // Returns the removed keys, or { ok: false, reason: 'newer' } (newer data is never removed).
    startFresh() {
      if (isNewer()) return refuseNewer('*');
      const keep = new Set(PROTECTED_KEYS.map((n) => NS + n));
      const gone = [];
      for (const k of nsKeys()) {
        if (keep.has(k)) continue;
        try { backend.removeItem(k); gone.push(k); } catch (_) { /* stop quietly; reported by the list */ }
      }
      return gone;
    },

    // Erase everything in the namespace. Still never anything outside it.
    eraseAll() {
      if (isNewer()) return refuseNewer('*');
      const gone = [];
      for (const k of nsKeys()) {
        try { backend.removeItem(k); gone.push(k); } catch (_) { /* ignore */ }
      }
      return gone;
    },

    // Bytes counted toward the cap (2 per code unit, the v1 copy left out).
    usedBytes() {
      return usedBytes();
    },
  };
}
