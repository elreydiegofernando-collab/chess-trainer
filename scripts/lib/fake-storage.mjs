// An in-memory stand-in for the browser's localStorage, for Node tests.
// - `quota`: total characters (keys plus values); a write past it throws a
//   QuotaExceededError, like the real thing.
// - `failWrite(key)`: return true to make that write throw (a failure halfway).
// - `blocked`: every call throws (private browsing, storage turned off).
// - `ops`: every write, delete and clear, in order, so a test can show that a
//   key was never touched. `clearCalled` is true if anything called clear().
export class FakeStorage {
  constructor({ quota = Infinity, failWrite = null, blocked = false } = {}) {
    this.map = new Map();
    this.quota = quota;
    this.failWrite = failWrite;
    this.blocked = blocked;
    this.ops = [];
    this.clearCalled = false;
  }

  _guard() {
    if (this.blocked) {
      const e = new Error('storage is blocked');
      e.name = 'SecurityError';
      throw e;
    }
  }

  get length() {
    this._guard();
    return this.map.size;
  }

  key(i) {
    this._guard();
    return [...this.map.keys()][i] ?? null;
  }

  getItem(k) {
    this._guard();
    return this.map.has(String(k)) ? this.map.get(String(k)) : null;
  }

  setItem(k, v) {
    this._guard();
    k = String(k);
    v = String(v);
    this.ops.push({ op: 'set', key: k });
    if (this.failWrite && this.failWrite(k)) {
      const e = new Error('write failed');
      e.name = 'QuotaExceededError';
      throw e;
    }
    let total = 0;
    for (const [mk, mv] of this.map) if (mk !== k) total += mk.length + mv.length;
    total += k.length + v.length;
    if (total > this.quota) {
      const e = new Error('quota exceeded');
      e.name = 'QuotaExceededError';
      e.code = 22;
      throw e;
    }
    this.map.set(k, v);
  }

  removeItem(k) {
    this._guard();
    this.ops.push({ op: 'remove', key: String(k) });
    this.map.delete(String(k));
  }

  clear() {
    this.clearCalled = true;
    this.ops.push({ op: 'clear', key: '*' });
    this.map.clear();
  }

  // Test helpers, not part of the browser interface.
  plant(k, v) { this.map.set(String(k), String(v)); }
  snapshot() { return new Map(this.map); }
  resetOps() { this.ops = []; this.clearCalled = false; }
  keysTouched() { return this.ops.map((o) => o.key); }
}
