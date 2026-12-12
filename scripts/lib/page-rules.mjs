// The page rules `npm run check` enforces on site/ (T08; PRD 10, PLAN 2.6, P-L2).
// Pure functions on text, so scripts/test-boot.mjs can plant each failure.
//
//   checkHtml(html)            the CSP meta (first in <head>, exactly PRD 10, no
//                              'unsafe-), the referrer meta, no inline script,
//                              no <style>, no style or on...= attribute, no
//                              javascript: href or src, <meta charset> in the
//                              first 1024 bytes
//   checkJs(files, allowList)  banned markup-writing and code-building calls in
//                              site/js/, except the files listed by path
//
//   checkHtmlFiles(files)      checkHtml on each page of a list
//   checkSiteHtml(siteDir)     the same on every .html file under site/
//
// Each returns an array of problem messages (empty when the page is fine).
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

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

// A link that runs code. Tabs, newlines, spaces and numeric or named character
// references inside the scheme are ignored by browsers, so they are ignored here too.
function isJavascriptUrl(value) {
  const decoded = String(value)
    .replace(/&#x([0-9a-f]+);?/gi, (_, h) => String.fromCodePoint(Math.min(parseInt(h, 16), 0x10ffff)))
    .replace(/&#(\d+);?/g, (_, d) => String.fromCodePoint(Math.min(Number(d), 0x10ffff)))
    .replace(/&(?:Tab|NewLine);?/gi, '')
    .replace(/&colon;?/gi, ':');
  return /^javascript:/i.test(decoded.replace(/[\x00-\x20]/g, ''));
}

const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

export function checkHtml(htmlRaw, file = 'index.html') {
  const problems = [];
  const html = stripComments(htmlRaw);
  const tags = parseTags(html);

  // The CSP meta is the first tag inside <head>.
  const headAt = tags.findIndex((t) => t.name === 'head');
  const first = headAt >= 0 ? tags[headAt + 1] : undefined;
  const isCsp = (t) => t && t.name === 'meta' && (t.attrs.get('http-equiv') || '').toLowerCase() === 'content-security-policy';
  if (!isCsp(first)) problems.push(`${file}: the Content-Security-Policy <meta> must be the first tag in <head>`);

  const csps = tags.filter(isCsp);
  if (csps.length === 0) problems.push(`${file}: the Content-Security-Policy <meta> is missing`);
  for (const t of csps) {
    const content = t.attrs.get('content') || '';
    if (/'unsafe-/i.test(content)) problems.push(`${file}: the CSP holds an 'unsafe-... source (never 'unsafe-inline' or 'unsafe-eval')`);
    const got = parseCsp(content);
    for (const [name, want] of Object.entries(REQUIRED_CSP)) {
      const have = got.get(name);
      if (!have) {
        problems.push(`${file}: the CSP is missing ${name} (PRD 10)`);
        continue;
      }
      const okScript = name === 'script-src' && same(have, ["'self'", "'wasm-unsafe-eval'"]);
      if (!same(have, want) && !okScript) problems.push(`${file}: the CSP ${name} is "${have.join(' ')}", PRD 10 says "${want.join(' ')}"`);
    }
    for (const name of got.keys()) {
      if (!(name in REQUIRED_CSP)) problems.push(`${file}: the CSP has a directive PRD 10 does not list: ${name}`);
    }
  }
  if (/'unsafe-/i.test(html) && csps.length === 0) problems.push(`${file}: an 'unsafe-... source appears on the page`);

  // Referrer policy.
  if (!tags.some((t) => t.name === 'meta' && t.attrs.get('name') === 'referrer' && /^(no-referrer|same-origin)$/i.test(t.attrs.get('content') || ''))) {
    problems.push(`${file}: the <meta name="referrer"> tag is missing (no-referrer)`);
  }

  // No inline script, no inline style, no event attributes.
  for (const t of tags) {
    if (t.name === 'script') {
      if (!t.attrs.has('src')) problems.push(`${file}: an inline <script> (every script must be a file)`);
      else {
        const close = html.indexOf('</script', t.end);
        if (close >= 0 && html.slice(t.end, close).trim() !== '') problems.push(`${file}: a <script src> that also holds inline code`);
      }
    }
    if (t.name === 'style') problems.push(`${file}: a <style> tag (styles live in site/css/)`);
    for (const name of t.attrs.keys()) {
      if (name === 'style') problems.push(`${file}: an inline style attribute on <${t.name}>`);
      if (/^on/.test(name)) problems.push(`${file}: an event attribute (${name}) on <${t.name}>`);
      if (name === 'srcdoc') problems.push(`${file}: a srcdoc attribute on <${t.name}>`);
      if ((name === 'href' || name === 'src') && isJavascriptUrl(t.attrs.get(name))) problems.push(`${file}: a javascript: URL in ${name} on <${t.name}>`);
    }
  }

  // <meta charset> must sit inside the first 1024 bytes, or a browser may guess the encoding.
  const head = Buffer.from(htmlRaw, 'utf8').subarray(0, 1024).toString('latin1');
  const headLive = head.replace(/<!--[\s\S]*?-->/g, '').replace(/<!--[\s\S]*$/, '');
  if (!/<meta\s[^>]*\bcharset\s*=/i.test(headLive)) problems.push(`${file}: <meta charset> must appear within the first 1024 bytes`);
  return problems;
}

// htmlFiles: [{ path: 'index.html', text }]. Each page gets the same rules.
export function checkHtmlFiles(htmlFiles) {
  const problems = [];
  if (htmlFiles.length === 0) problems.push('site: no .html file found');
  for (const f of htmlFiles) problems.push(...checkHtml(f.text, f.path));
  return problems;
}

// Every .html file under the site folder (not only index.html). Depth and file
// count are capped. `siteDir` is a folder path.
export function checkSiteHtml(siteDir) {
  const found = [];
  const walk = (dir, depth) => {
    if (depth > 8 || found.length > 500) return;
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) walk(full, depth + 1);
      else if (/\.html?$/i.test(entry.name)) found.push({ path: relative(siteDir, full).split(sep).join('/'), text: readFileSync(full, 'utf8') });
    }
  };
  walk(siteDir, 0);
  return checkHtmlFiles(found);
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
