// A very small page for Node tests of the screens (T09): enough of the DOM for ui/text.js's el(),
// the board, the promotion picker and the game screen. It is not a browser: no layout, no css.
// Install it with installFakeDom() before importing any ui module.
export class FakeText {
  constructor(s) {
    this.textNode = String(s);
    this.parent = null;
  }
  get nodeValue() {
    return this.textNode;
  }
}

export class FakeNode {
  constructor(tag) {
    this.tag = tag;
    this.attrs = new Map();
    this.children = [];
    this.parent = null;
    this.listeners = new Map();
    this.props = new Map(); // css custom properties set through style.setProperty
    const props = this.props;
    this.style = { setProperty: (k, v) => props.set(k, String(v)), getPropertyValue: (k) => props.get(k) || '' };
  }

  setAttribute(k, v) {
    this.attrs.set(k, String(v));
  }
  getAttribute(k) {
    return this.attrs.has(k) ? this.attrs.get(k) : null;
  }
  removeAttribute(k) {
    this.attrs.delete(k);
  }
  hasAttribute(k) {
    return this.attrs.has(k);
  }
  get className() {
    return this.attrs.get('class') || '';
  }
  set className(v) {
    this.attrs.set('class', String(v));
  }
  get hidden() {
    return this.attrs.has('hidden');
  }
  set hidden(v) {
    if (v) this.attrs.set('hidden', '');
    else this.attrs.delete('hidden');
  }

  _adopt(n) {
    if (n instanceof FakeNode || n instanceof FakeText) {
      if (n.parent) n.parent.children = n.parent.children.filter((c) => c !== n);
      n.parent = this;
    }
    return n;
  }
  append(...nodes) {
    for (const n of nodes) this.children.push(this._adopt(typeof n === 'string' ? new FakeText(n) : n));
  }
  prepend(...nodes) {
    this.children.unshift(...nodes.map((n) => this._adopt(typeof n === 'string' ? new FakeText(n) : n)));
  }
  replaceChildren(...nodes) {
    for (const c of this.children) c.parent = null;
    this.children = [];
    this.append(...nodes);
  }
  remove() {
    if (this.parent) this.parent.children = this.parent.children.filter((c) => c !== this);
    this.parent = null;
  }
  contains(n) {
    for (let x = n; x; x = x.parent) if (x === this) return true;
    return false;
  }
  get isConnected() {
    let x = this;
    while (x.parent) x = x.parent;
    return x === globalThis.document.body;
  }
  set textContent(v) {
    this.replaceChildren(new FakeText(v));
  }
  get textContent() {
    return this.children.map((c) => (c instanceof FakeText ? c.textNode : c.textContent)).join('');
  }

  addEventListener(type, fn) {
    if (!this.listeners.has(type)) this.listeners.set(type, []);
    this.listeners.get(type).push(fn);
  }
  dispatch(type, ev = {}) {
    const event = { target: this, preventDefault() {}, ...ev };
    for (const fn of this.listeners.get(type) || []) fn(event);
    // events bubble to the parents' listeners, like the board's keydown
    if (this.parent && this.parent instanceof FakeNode) this.parent.dispatch(type, event);
  }
  click() {
    if (this.hasAttribute('disabled')) return;
    this.dispatch('click');
  }
  focus() {
    globalThis.document.activeElement = this;
  }

  // Every element below this one that passes `test`.
  findAll(test) {
    const out = [];
    for (const c of this.children) {
      if (c instanceof FakeNode) {
        if (test(c)) out.push(c);
        out.push(...c.findAll(test));
      }
    }
    return out;
  }
  querySelectorAll(selector) {
    return this.findAll((n) => n.tag === selector);
  }
  querySelector(selector) {
    return this.querySelectorAll(selector)[0] || null;
  }
}

export function installFakeDom() {
  const body = new FakeNode('body');
  globalThis.document = {
    body,
    activeElement: null,
    createElement: (tag) => new FakeNode(tag),
    createTextNode: (s) => new FakeText(s),
  };
  return body;
}

export const hasClass = (node, name) => node.className.split(/\s+/).includes(name);
export const byClass = (root, name) => root.findAll((n) => hasClass(n, name));
export const byText = (root, text) => root.findAll((n) => n.tag === 'button' && n.textContent.includes(text));
