// Storage v2: the namespace, validated reads, loud writes, the size cap
// (PLAN 2.4, PRD 7.0). No page access: the browser's storage object is handed
// in as `backend`, so every rule runs in Node against an in-memory copy.
//
// The only foreign keys this module knows are today's two (V1_KEY, WHY_KEY),
// and it can only READ V1_KEY (readV1Raw). Nothing here can write or delete
// anything outside the namespace, and nothing calls clear().
import {
  KEYS, JSON_KEYS, PROTECTED_KEYS, validateKey, validateCorrupt, FORMAT, DAY_MS,
} from './schema.js';

export const V1_KEY = 'chessTrainer.v1';
export const WHY_KEY = 'chessTrainer.whyFolded';
export const SIZE_CAP = 1500000; // bytes, all the app's keys together (PROPOSED in 2.4)
export const CORRUPT_CAP = 256 * 1024; // bytes, the v2.corrupt slot
// A read allows stamps this far ahead of the clock (a phone clock set wrong must
// not make saved progress look gone). Restore uses the stricter one day.
export const READ_FUTURE_SLACK_MS = 400 * DAY_MS;

// 'chessTrainer:' + first path segment + ':'. The segment is the app folder, so
// /chess-trainer/ gives chess-trainer and the localhost root gives local.
export function namespaceFor(pathname) {
  const p = typeof pathname === 'string' ? pathname : '/';
  const parts = p.split('/');
  const seg = parts[1] || '';
  const hasMore = parts.length > 2; // something follows the segment
  let name = 'local';
  if (seg && (hasMore || !seg.includes('.'))) name = /^[A-Za-z0-9._-]{1,64}$/.test(seg) ? seg : 'other';
  return 'chessTrainer:' + name + ':';
}

const encoder = new TextEncoder();
const byteLen = (s) => encoder.encode(s).length;

export function createStorage({ backend, pathname, now = Date.now, onEvent = () => {} }) {
  const NS = namespaceFor(pathname);
  const ctx = () => ({ now: now(), futureSlackMs: READ_FUTURE_SLACK_MS });
  const emit = (ev) => { try { onEvent(ev); } catch (_) { /* a listener must not break storage */ } };
  const known = (name) => KEYS.includes(name);

  function get(name) {
    return backend.getItem(NS + name);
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

  function usedBytes(skipName) {
    let total = 0;
    for (const k of nsKeys()) {
      if (skipName && k === NS + skipName) continue;
      total += byteLen(backend.getItem(k) || '');
    }
    return total;
  }

  function failReason(e) {
    const full = e && (e.name === 'QuotaExceededError' || e.code === 22 || e.code === 1014);
    return full ? 'full' : 'blocked';
  }

  // The one place a write happens. Always inside the namespace, never throws.
  function put(name, text, ownCap) {
    if (!known(name)) throw new TypeError('unknown storage key');
    try {
      if (!ownCap && usedBytes(name) + byteLen(text) > SIZE_CAP) {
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
      if (byteLen(JSON.stringify(env)) > CORRUPT_CAP) {
        env.truncated = true;
        let cut = Math.max(0, CORRUPT_CAP - 1000);
        env.raw = raw.slice(0, cut);
        while (byteLen(JSON.stringify(env)) > CORRUPT_CAP && cut > 0) {
          cut = Math.floor(cut * 0.9);
          env.raw = raw.slice(0, cut);
        }
      }
      // The slot has its own cap, so a huge bad value cannot stop it being kept.
      return put('v2.corrupt', JSON.stringify(env), true).ok;
    } catch (_) {
      return false;
    }
  }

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
      if (raw === null) return { status: 'missing' };
      if (raw.length > SIZE_CAP) {
        quarantine(name, raw, 'tooBig');
        return { status: 'corrupt', rule: 'tooBig' };
      }
      let parsed;
      try { parsed = JSON.parse(raw); } catch (_) {
        quarantine(name, raw, 'notJson');
        return { status: 'corrupt', rule: 'notJson' };
      }
      // A file from a newer version is not "gone": say so and touch nothing.
      if (name === 'v2' && parsed && typeof parsed === 'object' && parsed.meta && typeof parsed.meta.format === 'number' && parsed.meta.format > FORMAT) {
        return { status: 'newer' };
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
      const r = validateKey(name, value, { now: now(), futureSlackMs: READ_FUTURE_SLACK_MS });
      if (!r.ok) {
        emit({ type: 'saveFailed', key: name, reason: 'invalid', rule: r.rule });
        return { ok: false, reason: 'invalid', rule: r.rule };
      }
      return put(name, JSON.stringify(r.value));
    },

    // The raw v1 copy (text, not JSON). Written before the upgrade.
    saveV1Copy(raw) {
      if (typeof raw !== 'string') throw new TypeError('raw string needed');
      return put('v2.v1copy', raw);
    },
    readV1Copy() {
      try { return get('v2.v1copy'); } catch (_) { return null; }
    },

    // The kept bad value, for Restore help. Never rendered by the app.
    readCorrupt() {
      let raw;
      try { raw = get('v2.corrupt'); } catch (_) { return { status: 'blocked' }; }
      if (raw === null) return { status: 'missing' };
      try {
        const r = validateCorrupt(JSON.parse(raw), ctx());
        if (r.ok) return { status: 'ok', value: r.value };
      } catch (_) { /* fall through */ }
      return { status: 'holds' }; // something is there; it is never overwritten
    },

    remove(name) {
      if (!known(name)) throw new TypeError('unknown storage key');
      try { backend.removeItem(NS + name); return { ok: true }; } catch (_) { return { ok: false, reason: 'blocked' }; }
    },

    // "Start fresh": everything in the namespace except the three protected keys.
    startFresh() {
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
      const gone = [];
      for (const k of nsKeys()) {
        try { backend.removeItem(k); gone.push(k); } catch (_) { /* ignore */ }
      }
      return gone;
    },

    usedBytes() {
      return usedBytes();
    },
  };
}
