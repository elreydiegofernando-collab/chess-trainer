// The page rules `npm run check` enforces on site/ (T08; PRD 10, PLAN 2.6, P-L2).
// Pure functions on text, so scripts/test-boot.mjs can plant each failure.
//
//   checkHtml(html)            the CSP meta (first in <head>, exactly PRD 10, no
//                              'unsafe-), the referrer meta, no inline script,
//                              no <style>, no style or on...= attribute
//   checkJs(files, allowList)  banned markup-writing and code-building calls in
//                              site/js/, except the files listed by path
//
// Each returns an array of problem messages (empty when the page is fine).

// PRD 10, word for word. `script-src` may also hold 'wasm-unsafe-eval' (only if
// Safari blocks the engine), and nothing else.
export const REQUIRED_CSP = Object.freeze({
  'default-src': ["'none'"],
  'script-src': ["'self'"],
  'worker-src': ["'self'"],
  'connect-src': ["'self'"],
  'img-src': ["'self'", 'data:'],
  'style-src': ["'self'"],
  'font-src': ["'self'"],
  'manifest-src': ["'self'"],
  'base-uri': ["'none'"],
  'form-action': ["'none'"],
  'object-src': ["'none'"],
});

// Retiring files, allowed by path until T28 deletes them (PLAN 2.6).
export const BANNED_CALL_ALLOW_LIST = Object.freeze(['js/app.js', 'js/learn.js']);

export const BANNED_CALLS = Object.freeze([
  ['innerHTML', /\binnerHTML\b/],
  ['outerHTML', /\bouterHTML\b/],
  ['insertAdjacentHTML', /\binsertAdjacentHTML\b/],
  ['document.write', /\bdocument\s*\.\s*write(?:ln)?\b/],
  ['DOMParser', /\bDOMParser\b/],
  ['createContextualFragment', /\bcreateContextualFragment\b/],
  ['setHTMLUnsafe', /\bsetHTMLUnsafe\b/],
  ['srcdoc', /srcdoc/i],
  ['new Function', /\bnew\s+Function\b/],
  ['a string passed to setTimeout or setInterval', /\bset(?:Timeout|Interval)\s*\(\s*['"`]/],
]);

const stripComments = (html) => html.replace(/<!--[\s\S]*?-->/g, '');

// Every tag with its attribute names and values. Quoted values may hold ">".
export function parseTags(html) {
  const tags = [];
  const tagRe = /<([a-zA-Z][a-zA-Z0-9-]*)((?:"[^"]*"|'[^']*'|[^'">])*)>/g;
  for (const m of html.matchAll(tagRe)) {
    const attrs = new Map();
    const attrRe = /([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;
    for (const a of m[2].matchAll(attrRe)) attrs.set(a[1].toLowerCase(), a[2] ?? a[3] ?? a[4] ?? '');
    tags.push({ name: m[1].toLowerCase(), attrs, end: m.index + m[0].length });
  }
  return tags;
}

function parseCsp(content) {
  const out = new Map();
  for (const part of content.split(';')) {
    const words = part.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) continue;
    out.set(words[0].toLowerCase(), words.slice(1));
  }
  return out;
}

const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

export function checkHtml(htmlRaw) {
  const problems = [];
  const html = stripComments(htmlRaw);
  const tags = parseTags(html);

  // The CSP meta is the first tag inside <head>.
  const headAt = tags.findIndex((t) => t.name === 'head');
  const first = headAt >= 0 ? tags[headAt + 1] : undefined;
  const isCsp = (t) => t && t.name === 'meta' && (t.attrs.get('http-equiv') || '').toLowerCase() === 'content-security-policy';
  if (!isCsp(first)) problems.push('index.html: the Content-Security-Policy <meta> must be the first tag in <head>');

  const csps = tags.filter(isCsp);
  if (csps.length === 0) problems.push('index.html: the Content-Security-Policy <meta> is missing');
  for (const t of csps) {
    const content = t.attrs.get('content') || '';
    if (/'unsafe-/i.test(content)) problems.push("index.html: the CSP holds an 'unsafe-... source (never 'unsafe-inline' or 'unsafe-eval')");
    const got = parseCsp(content);
    for (const [name, want] of Object.entries(REQUIRED_CSP)) {
      const have = got.get(name);
      if (!have) {
        problems.push(`index.html: the CSP is missing ${name} (PRD 10)`);
        continue;
      }
      const okScript = name === 'script-src' && same(have, ["'self'", "'wasm-unsafe-eval'"]);
      if (!same(have, want) && !okScript) problems.push(`index.html: the CSP ${name} is "${have.join(' ')}", PRD 10 says "${want.join(' ')}"`);
    }
    for (const name of got.keys()) {
      if (!(name in REQUIRED_CSP)) problems.push(`index.html: the CSP has a directive PRD 10 does not list: ${name}`);
    }
  }
  if (/'unsafe-/i.test(html) && csps.length === 0) problems.push("index.html: an 'unsafe-... source appears on the page");

  // Referrer policy.
  if (!tags.some((t) => t.name === 'meta' && t.attrs.get('name') === 'referrer' && /^(no-referrer|same-origin)$/i.test(t.attrs.get('content') || ''))) {
    problems.push('index.html: the <meta name="referrer"> tag is missing (no-referrer)');
  }

  // No inline script, no inline style, no event attributes.
  for (const t of tags) {
    if (t.name === 'script') {
      if (!t.attrs.has('src')) problems.push('index.html: an inline <script> (every script must be a file)');
      else {
        const close = html.indexOf('</script', t.end);
        if (close >= 0 && html.slice(t.end, close).trim() !== '') problems.push('index.html: a <script src> that also holds inline code');
      }
    }
    if (t.name === 'style') problems.push('index.html: a <style> tag (styles live in site/css/)');
    for (const name of t.attrs.keys()) {
      if (name === 'style') problems.push(`index.html: an inline style attribute on <${t.name}>`);
      if (/^on/.test(name)) problems.push(`index.html: an event attribute (${name}) on <${t.name}>`);
      if (name === 'srcdoc') problems.push(`index.html: a srcdoc attribute on <${t.name}>`);
    }
  }
  return problems;
}

// files: [{ path: 'js/ui/text.js', text }]
export function checkJs(files, allowList = BANNED_CALL_ALLOW_LIST) {
  const problems = [];
  for (const f of files) {
    if (allowList.includes(f.path)) continue;
    for (const [name, re] of BANNED_CALLS) {
      const m = re.exec(f.text);
      if (!m) continue;
      const line = f.text.slice(0, m.index).split('\n').length;
      problems.push(`${f.path}:${line}: uses ${name}, which is banned in site/js/ (PLAN 2.6)`);
    }
  }
  return problems;
}
