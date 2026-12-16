// Leak check: run before any push. Fails closed.
//
//   npm run leak-check            real check on this repo (never part of npm test)
//   node scripts/leak-check.mjs --self-test
//                                 plants each failure in a temporary repo and
//                                 proves the check catches it for its own reason
//
// Range: every commit in origin/<branch>..HEAD, where <branch> is the branch
// HEAD is on. Only v3-work and main are allowed (a detached HEAD or any other
// branch fails). The first push of v3-work, when origin/v3-work does not exist
// yet, uses origin/main..HEAD.
//
// What it scans, in every commit of the range: added file content (also UTF-16
// text), file names, the commit message, the author and committer, and tags
// that point into the range. It also fails when:
//   - _private/leak-patterns.txt is missing, empty, in a bad encoding or
//     tracked, or _private/ is not git-ignored,
//   - the identity is not the allowed handle and noreply address, or does not
//     come from the repo's own .git/config,
//   - the origin fetch or push URL holds a user or a token,
//   - any image, PDF, ZIP, gzip, 7z, RAR or old Office file is added or changed
//     outside site/icons/ (by extension or by the first bytes of the file);
//     site/icons/ is matched case-sensitively,
//   - a symbolic link (mode 120000) is added or changed anywhere,
//   - a file is added or changed under site/icons/ that is not one of the
//     listed icons (exact path) with its listed SHA-256 (ICON_LIST),
//   - a gitlink (a submodule entry, mode 160000) is added or changed,
//   - a file object in the range is missing from the repository (a submodule
//     entry is not a file object; it is reported as a gitlink).
//
// Private patterns (names, addresses, host names) live only in the git-ignored
// _private/leak-patterns.txt: one pattern per line, plain text, any case; blank
// lines and lines starting with # are skipped. The file must be UTF-8 or ASCII.
// This file holds only generic pattern classes. It prints the class and the
// file or commit, never the matched text. The same output goes to
// _private/leak-check-<date>-<time>.txt.
//
// The generic patterns below are written so this source does not match them,
// so no self-exemption is needed.
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ALLOWED_NAME = 'elreydiegofernando-collab';
const ALLOWED_EMAIL = '346021737+elreydiegofernando-collab@users.noreply.github.com';
const PRIVATE_REL = '_private/leak-patterns.txt';
const FS = '\x1f';
const NUL = '\0';

// Generic classes matched against text (content lines, messages, identities, tags).
const TEXT_CLASSES = [
  ['windows-user-path', /[A-Za-z](?::|%3A)(?:[\\/]|%5C|%2F)+Users(?:[\\/]|%5C|%2F)/i],
  ['windows-user-path', /\/[a-z]\/Users\//i],
  ['tailnet-host-name', /\.ts\.net/i],
  ['tailnet-address', new RegExp('fd7a:' + '115c:' + 'a1e0:', 'i')],
  [
    'private-network-address',
    /(?<![\d.])(?:10\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01])|192\.168|100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7]))\.\d{1,3}\.\d{1,3}(?!\d|\.\d)/,
  ],
];
// Generic classes matched against file names only.
const NAME_CLASSES = [['backup-file-name', /(?:\.backup\.json|-backup[^/]*\.json)$/i]];
const IMAGE_EXT = /\.(?:png|jpe?g|jfif|gif|webp|bmp|tiff?|heic|heif|avif|svg|ico|dng|psd|mov|mp4|pdf)$/i;
const ICONS_DIR = 'site/icons/';
// The only files that may be added or changed under site/icons/: exact path and
// the SHA-256 of the bytes. Any other name, or a changed hash, is a finding.
// Changing an icon on purpose means changing its hash here in the same commit.
const ICON_LIST = {
  'site/icons/apple-touch-icon-180.png': '20de3044376839ba9acb1135921a54d940109f0e5662f3e89d3ebc862bbd10a1',
  'site/icons/favicon-32.png': 'd9468141e6eb3ddffcd296a66072d0466e5dac890385b9580bbf0db9214133d9',
  'site/icons/icon-192.png': 'fcd57dc799bdcc02c399e3f71bf89de37b7d947ed9f3029d4c36f505c6f9360e',
  'site/icons/icon-512.png': '04ed8d93eff8ced18d35aeca310bc247acc9a791581203b59af28f3684bb8626',
  'site/icons/icon-maskable-512.png': '31b01bd65bec5f9d20c36c376342636155a3250523e574489e1a14ea14468ecd',
};
const SECRET_URL = [/^[a-z][a-z0-9+.-]*:\/\/[^/]*@/i, /gh[pousr]_[A-Za-z0-9]{20,}/, /github_pat_/i];
const ALLOWED_BRANCHES = ['v3-work', 'main'];

function git(repo, args) {
  const r = spawnSync('git', ['--no-replace-objects', '-c', 'core.quotepath=false', ...args], {
    cwd: repo,
    encoding: 'utf8',
    maxBuffer: 1024 * 1024 * 1024,
    windowsHide: true,
  });
  return { ok: r.status === 0, status: r.status, out: r.stdout || '', err: r.stderr || '' };
}

// Returns { patterns, badEncoding }. A UTF-16 or ANSI file would silently turn
// every pattern off, so those fail closed.
function readPatterns(file) {
  let raw = fs.readFileSync(file);
  const utf16 = raw.length >= 2 && ((raw[0] === 0xff && raw[1] === 0xfe) || (raw[0] === 0xfe && raw[1] === 0xff));
  if (raw.length >= 3 && raw[0] === 0xef && raw[1] === 0xbb && raw[2] === 0xbf) raw = raw.subarray(3);
  const text = raw.toString('utf8');
  const badEncoding = utf16 || text.includes(NUL) || text.includes('\uFFFD');
  const patterns = [];
  for (const line0 of text.split(/\r?\n/)) {
    const line = line0.trim();
    if (!line || line.startsWith('#')) continue;
    patterns.push(line.toLowerCase());
  }
  return { patterns, badEncoding };
}

function pad(n) {
  return String(n).padStart(2, '0');
}
function stamp(d = new Date()) {
  return {
    file: `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}`,
    text: `${d.getMonth() + 1}/${d.getDate()}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())} (this PC's clock)`,
  };
}

// True when the first bytes look like an image or video container.
function looksLikeImage(head) {
  const h = (...b) => b.every((v, i) => head[i] === v);
  if (head.length >= 4 && h(0x89, 0x50, 0x4e, 0x47)) return true; // PNG
  if (head.length >= 3 && h(0xff, 0xd8, 0xff)) return true; // JPEG
  if (head.length >= 4 && h(0x47, 0x49, 0x46, 0x38)) return true; // GIF
  if (head.length >= 12 && h(0x52, 0x49, 0x46, 0x46) && head.toString('latin1', 8, 12) === 'WEBP') return true;
  if (head.length >= 8 && head.toString('latin1', 4, 8) === 'ftyp') return true; // HEIC, MP4, MOV
  if (head.length >= 4 && (h(0x49, 0x49, 0x2a, 0x00) || h(0x4d, 0x4d, 0x00, 0x2a))) return true; // TIFF, DNG (II*\0, MM\0*)
  if (head.length >= 2 && h(0x42, 0x4d)) return true; // BMP ("BM")
  if (head.length >= 4 && h(0x25, 0x50, 0x44, 0x46)) return true; // PDF (%PDF)
  if (head.length >= 4 && h(0x38, 0x42, 0x50, 0x53)) return true; // PSD (8BPS)
  if (head.length >= 2 && h(0x1f, 0x8b)) return true; // gzip
  if (head.length >= 6 && h(0x37, 0x7a, 0xbc, 0xaf, 0x27, 0x1c)) return true; // 7z
  if (head.length >= 6 && h(0x52, 0x61, 0x72, 0x21, 0x1a, 0x07)) return true; // RAR (Rar!, versions 4 and 5)
  if (head.length >= 8 && h(0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1)) return true; // old Office (.doc, .xls, .ppt)
  if (head.length >= 4 && h(0x50, 0x4b, 0x03, 0x04)) return true; // ZIP (PK\x03\x04), also Office files
  return false;
}

// First bytes of each commit:path blob, from one git call. Returns null on
// failure, else one { head, missing } per spec (`missing` when git has no such
// object; the caller decides whether that is allowed).
function sniffHeads(repo, specs) {
  if (specs.length === 0) return [];
  const r = spawnSync('git', ['--no-replace-objects', 'cat-file', '--batch'], {
    cwd: repo,
    input: specs.join('\n') + '\n',
    maxBuffer: 1024 * 1024 * 1024,
    windowsHide: true,
  });
  if (r.status !== 0) return null;
  const buf = r.stdout;
  const heads = [];
  let pos = 0;
  for (let i = 0; i < specs.length; i++) {
    const nl = buf.indexOf(10, pos);
    if (nl < 0) return null;
    const parts = buf.toString('latin1', pos, nl).split(' ');
    pos = nl + 1;
    if (parts[parts.length - 1] === 'missing') {
      heads.push({ head: Buffer.alloc(0), missing: true });
      continue;
    }
    if (parts[parts.length - 1] === 'submodule') {
      // A submodule entry: git prints "<sha> submodule" and no content follows.
      heads.push({ head: Buffer.alloc(0), missing: false });
      continue;
    }
    if (parts.length < 3) return null;
    const size = Number(parts[parts.length - 1]);
    if (!Number.isFinite(size)) return null;
    heads.push({ head: parts[parts.length - 2] === 'blob' ? buf.subarray(pos, pos + Math.min(size, 16)) : Buffer.alloc(0), missing: false });
    pos += size + 1;
  }
  return heads;
}

// SHA-256 of one commit:path blob, or null when git cannot read it.
function blobSha256(repo, spec) {
  const r = spawnSync('git', ['--no-replace-objects', 'cat-file', 'blob', spec], { cwd: repo, maxBuffer: 1024 * 1024 * 1024, windowsHide: true });
  return r.status === 0 ? createHash('sha256').update(r.stdout).digest('hex') : null;
}

// Runs every check on `repo`. Returns { findings, info, rangeText, commitCount }.
// `opts.icons` replaces the icon list (the self-test uses its own made-up one).
export function runCheck(repo, opts = {}) {
  const icons = opts.icons || ICON_LIST;
  const findings = [];
  const info = [];
  const seen = new Set();
  const add = (cls, where) => {
    const key = `${cls}\t${where}`;
    if (seen.has(key)) return;
    seen.add(key);
    findings.push({ cls, where });
  };
  let rangeText = '(none)';
  let commitCount = 0;
  try {
    // 1. Private pattern file and folder.
    const pfile = path.join(repo, ...PRIVATE_REL.split('/'));
    let patterns = [];
    if (!fs.existsSync(pfile) || !fs.statSync(pfile).isFile()) {
      add('private-file-missing', PRIVATE_REL);
    } else {
      const read = readPatterns(pfile);
      if (read.badEncoding) add('private-file-encoding', PRIVATE_REL);
      else if (read.patterns.length === 0) add('private-file-empty', PRIVATE_REL);
      patterns = read.patterns;
    }
    const ls = git(repo, ['ls-files', '-z']);
    if (!ls.ok) add('tracked-unreadable', 'git ls-files');
    const tracked = ls.out.split(NUL).filter(Boolean);
    if (tracked.some((p) => p.startsWith('_private/'))) add('private-file-tracked', '_private/');
    if (git(repo, ['check-ignore', '-q', '--no-index', '_private/']).status !== 0) add('private-folder-not-ignored', '_private/');

    const textHits = (text) => {
      const variants = [text];
      if (text.includes(NUL)) variants.push(text.replace(/\0/g, '')); // UTF-16 text read as bytes
      const hits = new Set();
      for (const v of variants) {
        const lower = v.toLowerCase();
        if (patterns.some((p) => lower.includes(p))) hits.add('private-pattern');
        for (const [cls, re] of TEXT_CLASSES) if (re.test(v)) hits.add(cls);
      }
      return hits;
    };
    const pathLabel = (p) => (textHits(p).size > 0 ? '(path hidden)' : p);

    // 2. Identity, from the repo's own config file only.
    const cfg = git(repo, ['config', '--show-origin', '--get-regexp', '^user\\.(name|email)$']);
    const effective = {};
    for (const line of cfg.out.split('\n')) {
      const tab = line.indexOf('\t');
      if (tab < 0) continue;
      const rest = line.slice(tab + 1).replace(/\r$/, '');
      const sp = rest.indexOf(' ');
      if (sp < 0) continue;
      effective[rest.slice(0, sp)] = { origin: line.slice(0, tab), value: rest.slice(sp + 1) };
    }
    for (const [key, want] of [
      ['user.name', ALLOWED_NAME],
      ['user.email', ALLOWED_EMAIL],
    ]) {
      const e = effective[key];
      if (!e) add('identity-config', `${key} is not set`);
      else if (!/^file:(?:.*[\\/])?\.git[\\/]config$/.test(e.origin)) add('identity-config', `${key} does not come from the local .git/config`);
      else if (e.value !== want) add('identity-config', `${key} is not the allowed value`);
    }

    // 3. Remote URLs (fetch and push).
    const fetchUrls = git(repo, ['remote', 'get-url', '--all', 'origin']);
    const pushUrls = git(repo, ['remote', 'get-url', '--push', '--all', 'origin']);
    const urls = (r) => r.out.split('\n').map((s) => s.trim()).filter(Boolean);
    if (!fetchUrls.ok || urls(fetchUrls).length === 0) add('remote-url', 'origin is not set');
    else if (urls(fetchUrls).some((u) => SECRET_URL.some((re) => re.test(u)))) add('remote-url-credentials', 'origin URL holds a user or token');
    if (!pushUrls.ok || urls(pushUrls).length === 0) add('remote-url', 'origin push URL is not set');
    else if (!seen.has('remote-url-credentials\torigin URL holds a user or token') && urls(pushUrls).some((u) => SECRET_URL.some((re) => re.test(u)))) add('remote-url-credentials', 'origin push URL holds a user or token');

    // 4. Range, from the branch HEAD is on.
    const sym = git(repo, ['symbolic-ref', '--short', 'HEAD']);
    const branch = sym.out.trim();
    let base = null;
    if (!sym.ok || !branch) {
      add('range-branch', 'HEAD is detached');
    } else if (!ALLOWED_BRANCHES.includes(branch)) {
      add('range-branch', 'HEAD is on a branch other than v3-work or main');
    } else {
      const candidates = branch === 'v3-work' ? ['v3-work', 'main'] : ['main'];
      base = candidates.find((n) => git(repo, ['rev-parse', '--verify', '-q', `refs/remotes/origin/${n}`]).ok) || null;
      if (!base) add('range-missing', `no origin/${candidates.join(' and no origin/')}`);
    }
    if (base) {
      const range = `refs/remotes/origin/${base}..HEAD`;
      rangeText = `origin/${base}..HEAD`;
      const log = git(repo, ['log', '-z', range, `--format=%H${FS}%an${FS}%ae${FS}%cn${FS}%ce${FS}%B`]);
      if (!log.ok) {
        add('range-unreadable', rangeText);
      } else {
        const commits = [];
        for (const rec of log.out.split(NUL)) {
          const t = rec.replace(/^\n+/, '');
          if (!t) continue;
          const [h, an, ae, cn, ce, ...rest] = t.split(FS);
          if (!/^[0-9a-f]{40,64}$/.test(h) || ce === undefined) {
            add('commit-unreadable', 'a commit record in the range could not be read');
            continue;
          }
          commits.push({ h, an, ae, cn, ce, body: rest.join(FS) });
        }
        commitCount = commits.length;
        const inRange = new Set(commits.map((c) => c.h));
        const sniffSpecs = [];
        const sniffMeta = [];
        for (const c of commits) {
          const short = c.h.slice(0, 7);
          if (c.an !== ALLOWED_NAME || c.ae !== ALLOWED_EMAIL) add('commit-identity', `commit ${short} author`);
          if (c.cn !== ALLOWED_NAME || c.ce !== ALLOWED_EMAIL) add('commit-identity', `commit ${short} committer`);
          for (const [label, text] of [
            ['message', c.body],
            ['author', `${c.an}\n${c.ae}`],
            ['committer', `${c.cn}\n${c.ce}`],
          ]) {
            for (const cls of textHits(text)) add(cls, `commit ${short} ${label}`);
          }
          // File names.
          const ns = git(repo, ['diff-tree', '--root', '-r', '-m', '--no-renames', '--no-commit-id', '-z', '--raw', c.h]);
          if (!ns.ok) {
            add('commit-unreadable', `commit ${short} file names`);
          } else {
            const tok = ns.out.split(NUL);
            const sniffed = new Set();
            for (let i = 0; i + 1 < tok.length; i += 2) {
              // ":<old mode> <new mode> <old id> <new id> <status>" then the path
              const meta = /^:(\d+) (\d+) [0-9a-f]+ [0-9a-f]+ (\S+)$/.exec(tok[i].replace(/^\n+/, ''));
              const p = tok[i + 1];
              if (!p) continue;
              if (!meta) {
                add('commit-unreadable', `commit ${short} a file entry could not be read`);
                continue;
              }
              const status = meta[3];
              const newMode = meta[2];
              const label = pathLabel(p);
              for (const cls of textHits(p)) add(cls, `commit ${short} file name ${label}`);
              if (p.startsWith('_private/')) add('private-folder-in-range', `commit ${short} ${label}`);
              if (status[0] !== 'D') {
                for (const [cls, re] of NAME_CLASSES) if (re.test(p)) add(cls, `commit ${short} ${label}`);
                const inIcons = p.startsWith(ICONS_DIR); // case-sensitive, because git paths are case-sensitive
                if (newMode === '160000') {
                  // A submodule entry (gitlink): the project has none.
                  add('gitlink', `commit ${short} ${label}`);
                  continue;
                }
                if (newMode === '120000') {
                  // A symbolic link can point outside the repository: the project has none.
                  add('symlink', `commit ${short} ${label}`);
                }
                if (IMAGE_EXT.test(p) && !inIcons) add('image-outside-icons', `commit ${short} ${label}`);
                if (inIcons) {
                  // Only the exact listed icons, with their exact bytes.
                  if (!Object.hasOwn(icons, p)) add('icon-not-listed', `commit ${short} ${label}`);
                  else if (!sniffed.has(p)) {
                    sniffed.add(p);
                    const got = blobSha256(repo, `${c.h}:${p}`);
                    if (got === null) add('commit-unreadable', `commit ${short} ${label} object could not be read`);
                    else if (got !== icons[p]) add('icon-changed', `commit ${short} ${label}`);
                  }
                }
                if (!inIcons && !sniffed.has(p)) {
                  sniffed.add(p);
                  if (p.includes('\n')) {
                    add('file-name-unreadable', `commit ${short} ${label}`);
                  } else {
                    sniffSpecs.push(`${c.h}:${p}`);
                    sniffMeta.push({ short, label });
                  }
                }
              }
            }
          }
          // Added content, per file. A "+++ " line is a file header only before
          // the first hunk of a file, never inside a hunk.
          const d = git(repo, ['diff-tree', '-p', '--root', '-m', '--no-renames', '--no-commit-id', '--text', '--no-ext-diff', '--no-textconv', '-U0', c.h]);
          if (!d.ok) {
            add('commit-unreadable', `commit ${short} content`);
          } else {
            let cur = null;
            let inHeader = false;
            for (const line of d.out.split('\n')) {
              if (!inHeader && line.startsWith('diff --git ')) {
                cur = null;
                inHeader = true;
              } else if (inHeader && line.startsWith('+++ ')) {
                const p = line.slice(4).replace(/\r$/, '').replace(/\t$/, '');
                cur = p === '/dev/null' ? null : p.replace(/^b\//, '');
              } else if (inHeader && line.startsWith('@@')) {
                inHeader = false;
              } else if (!inHeader && cur && line.startsWith('+')) {
                for (const cls of textHits(line.slice(1))) add(cls, `commit ${short} file ${pathLabel(cur)}`);
              }
            }
          }
        }
        // Image signatures in the first bytes of added or changed files.
        const heads = sniffHeads(repo, sniffSpecs);
        if (!heads) add('commit-unreadable', 'file signatures could not be read');
        else {
          heads.forEach(({ head, missing }, i) => {
            const m = sniffMeta[i];
            if (missing) add('commit-unreadable', `commit ${m.short} ${m.label} object is missing`);
            else if (looksLikeImage(head)) {
              add('image-outside-icons', `commit ${m.short} ${m.label}`);
            }
          });
        }

        // Tags that point into the range. Records end with a NUL.
        const tags = git(repo, [
          'for-each-ref',
          '--format=%(objectname)%1f%(*objectname)%1f%(taggername)%1f%(taggeremail)%1f%(refname:short)%1f%(contents)%00',
          'refs/tags',
        ]);
        if (!tags.ok) {
          add('tags-unreadable', 'refs/tags');
        } else {
          for (const rec of tags.out.split(NUL)) {
            const t = rec.replace(/^\n+/, '');
            if (!t) continue;
            const [obj, peeled, tn, te, ref, ...rest] = t.split(FS);
            if (!/^[0-9a-f]{40,64}$/.test(obj) || ref === undefined) {
              add('tags-unreadable', 'a tag record could not be read');
              continue;
            }
            const contents = rest.join(FS);
            const target = peeled || obj;
            if (!inRange.has(target)) continue;
            const short = target.slice(0, 7);
            if (peeled) {
              const email = (te || '').replace(/^<|>$/g, '');
              if (tn !== ALLOWED_NAME || email !== ALLOWED_EMAIL) add('tag-identity', `tag at commit ${short}`);
            }
            const text = [ref, peeled ? contents : '', tn, te].join('\n');
            for (const cls of textHits(text)) add(cls, `tag at commit ${short}`);
          }
        }
      }
    }

    // 5. Images already tracked outside site/icons/ (listed, not failed).
    for (const p of tracked) {
      if (IMAGE_EXT.test(p) && !p.startsWith(ICONS_DIR)) info.push(`tracked image outside site/icons/: ${pathLabel(p)}`);
    }
  } catch (e) {
    add('check-error', `the check could not finish (${e && e.code ? e.code : 'unexpected error'})`);
  }
  return { findings, info, rangeText, commitCount };
}

function render(result, when) {
  const lines = [`leak-check ${when}`, `range: ${result.rangeText} (${result.commitCount} commits)`];
  for (const f of result.findings) lines.push(`FAIL ${f.cls} | ${f.where}`);
  for (const i of result.info) lines.push(`INFO ${i}`);
  lines.push(`${result.findings.length} findings`);
  return lines.join('\n') + '\n';
}

// ---------------------------------------------------------------- self-test

const TMP_PREFIX = 'chess-leakcheck-';
const MARKER = 'zzq-planted-marker';

function safeRemove(dir, created) {
  const tmp = path.resolve(os.tmpdir());
  const norm = (s) => (process.platform === 'win32' ? s.toLowerCase() : s);
  const full = path.resolve(dir);
  if (
    created.has(full) &&
    !dir.split(/[\\/]/).includes('..') &&
    norm(path.dirname(full)) === norm(tmp) &&
    path.basename(full).startsWith(TMP_PREFIX)
  ) {
    fs.rmSync(full, { recursive: true, force: true });
  }
}

// Runs the cases whose index leaves `part` when divided by `parts`.
// Prints one line per case; returns the number that failed.
function selfTest(part, parts) {
  const created = new Set();
  const mk = () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), TMP_PREFIX));
    created.add(path.resolve(dir));
    return dir;
  };
  const sh = (repo, ...args) => {
    const r = git(repo, args);
    if (!r.ok) throw new Error(`git ${args[0]} failed in the test repo`);
    return r.out.trim();
  };
  const dot = (...parts) => parts.join('.');
  const writeIn = (repo, rel, content) => {
    const full = path.join(repo, ...rel.split('/'));
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, content);
  };
  const utf16 = (text) => Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(text, 'utf16le')]);
  const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00]);
  const GIF = Buffer.from('GIF89a\x01\x00\x01\x00', 'latin1');
  const WEBP = Buffer.concat([Buffer.from('RIFF', 'latin1'), Buffer.from([0x24, 0x00, 0x00, 0x00]), Buffer.from('WEBPVP8 ', 'latin1')]);
  const TIFF_LE = Buffer.from([0x49, 0x49, 0x2a, 0x00, 0x08, 0x00, 0x00, 0x00]);
  const TIFF_BE = Buffer.from([0x4d, 0x4d, 0x00, 0x2a, 0x00, 0x00, 0x00, 0x08]);
  const BMP = Buffer.concat([Buffer.from('BM', 'latin1'), Buffer.from([0x3a, 0x00, 0x00, 0x00, 0x00, 0x00])]);
  const PDF = Buffer.from('%PDF-1.7\n', 'latin1');
  const PSD = Buffer.from([0x38, 0x42, 0x50, 0x53, 0x00, 0x01]);
  const ZIP = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00, 0x00, 0x00]);
  const GZIP = Buffer.from([0x1f, 0x8b, 0x08, 0x00, 0x00, 0x00, 0x00, 0x00]);
  const SEVENZ = Buffer.from([0x37, 0x7a, 0xbc, 0xaf, 0x27, 0x1c, 0x00, 0x04]);
  const RAR = Buffer.from([0x52, 0x61, 0x72, 0x21, 0x1a, 0x07, 0x00, 0xcf]);
  const OLE = Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1, 0x00, 0x00]);
  // The self-test's own made-up icon list: one name and the hash of PNG.
  const TEST_ICONS = { 'site/icons/ok.png': createHash('sha256').update(PNG).digest('hex') };
  const FTYP = Buffer.concat([Buffer.from([0x00, 0x00, 0x00, 0x18]), Buffer.from('ftypheic', 'latin1'), Buffer.from([0x00, 0x00, 0x00, 0x00])]);

  // One made-up template repo (base commit on main, origin/main, a work branch,
  // the allowed identity); each case gets a fast copy of it. The origin address
  // is made up and never created.
  const template = mk();
  sh(template, 'init', '-b', 'main');
  fs.appendFileSync(
    path.join(template, '.git', 'config'),
    [
      '[user]',
      `\tname = ${ALLOWED_NAME}`,
      `\temail = ${ALLOWED_EMAIL}`,
      '[commit]',
      '\tgpgsign = false',
      '[remote "origin"]',
      `\turl = ${path.join(os.tmpdir(), TMP_PREFIX + 'origin-never-created').split(path.sep).join('/')}`,
      '\tfetch = +refs/heads/*:refs/remotes/origin/*',
      '',
    ].join('\n'),
  );
  writeIn(template, '.gitignore', '_private/\n');
  writeIn(template, 'README.md', 'Made-up example repo.\n');
  sh(template, 'add', '--all');
  sh(template, 'commit', '-q', '-m', 'base');
  sh(template, 'update-ref', 'refs/remotes/origin/main', 'HEAD');
  sh(template, 'checkout', '-q', '-b', 'v3-work');

  function fixture(setup, opts) {
    const repo = mk();
    fs.cpSync(template, repo, { recursive: true });
    const write = (rel, content) => writeIn(repo, rel, content);
    const commit = (msg, ...extra) => {
      sh(repo, 'add', '--all');
      sh(repo, 'commit', '-q', ...extra, '-m', msg);
    };
    write(PRIVATE_REL, `# made-up patterns for the self-test\n${MARKER}\n`);
    const saved = { ...process.env };
    try {
      setup({ repo, sh: (...a) => sh(repo, ...a), write, commit, tmp: mk });
      return runCheck(repo, opts || { icons: TEST_ICONS });
    } finally {
      for (const k of Object.keys(process.env)) if (!(k in saved)) delete process.env[k];
      Object.assign(process.env, saved);
    }
  }

  const asOther = (fn) => {
    process.env.GIT_COMMITTER_NAME = 'Pat Example';
    process.env.GIT_COMMITTER_EMAIL = 'pat@example.com';
    try {
      fn();
    } finally {
      delete process.env.GIT_COMMITTER_NAME;
      delete process.env.GIT_COMMITTER_EMAIL;
    }
  };
  const simple = (c) => {
    c.write('site/app.js', 'x\n');
    c.commit('Add a file');
  };

  const cases = [
    {
      name: 'clean tree passes',
      setup: (c) => {
        c.write('site/icons/ok.png', PNG);
        c.write('site/app.js', 'export const a = 1;\n');
        c.commit('Add a harmless file');
      },
      expect: [],
    },
    {
      name: 'missing private file',
      setup: (c) => {
        fs.rmSync(path.join(c.repo, ...PRIVATE_REL.split('/')));
        simple(c);
      },
      expect: [['private-file-missing', /leak-patterns/]],
    },
    {
      name: 'empty private file',
      setup: (c) => {
        c.write(PRIVATE_REL, '# only a comment\n\n');
        simple(c);
      },
      expect: [['private-file-empty', /leak-patterns/]],
    },
    {
      name: 'private file in UTF-16 (would switch every pattern off)',
      setup: (c) => {
        c.write(PRIVATE_REL, utf16(`${MARKER}\n`));
        simple(c);
      },
      expect: [['private-file-encoding', /leak-patterns/]],
    },
    {
      name: 'private file in ANSI with an accented letter',
      setup: (c) => {
        c.write(PRIVATE_REL, Buffer.concat([Buffer.from('caf'), Buffer.from([0xe9, 0x0a]), Buffer.from(`${MARKER}\n`)]));
        simple(c);
      },
      expect: [['private-file-encoding', /leak-patterns/]],
    },
    {
      name: 'private pattern in file content',
      setup: (c) => {
        c.write('site/app.js', `// ${MARKER.toUpperCase()}\n`);
        c.commit('Add a file');
      },
      expect: [['private-pattern', /file site\/app\.js/]],
    },
    {
      name: 'private pattern in UTF-16 file content',
      setup: (c) => {
        c.write('site/u.txt', utf16(`${MARKER}\n`));
        c.commit('Add a file');
      },
      expect: [['private-pattern', /file site\/u\.txt/]],
    },
    {
      name: 'private pattern in a file name',
      setup: (c) => {
        c.write(`site/${MARKER}.txt`, 'x\n');
        c.commit('Add a file');
      },
      expect: [['private-pattern', /file name \(path hidden\)/]],
    },
    {
      name: 'private pattern in a commit message',
      setup: (c) => {
        c.write('site/app.js', 'x\n');
        c.commit(`Fix the ${MARKER} thing`);
      },
      expect: [['private-pattern', /message/]],
    },
    {
      name: 'private pattern after a unit separator in a commit message',
      setup: (c) => {
        c.write('site/app.js', 'x\n');
        c.commit(`Fix\x1fthing ${MARKER}`);
      },
      expect: [['private-pattern', /message/]],
    },
    {
      name: 'private pattern after a record separator in a tag message',
      setup: (c) => {
        simple(c);
        c.sh('tag', '-a', 'v-test', '-m', `release\x1e ${MARKER}`);
      },
      expect: [['private-pattern', /tag at commit/]],
    },
    {
      name: 'private pattern in a tag',
      setup: (c) => {
        simple(c);
        c.sh('tag', '-a', 'v-test', '-m', `release ${MARKER}`);
      },
      expect: [['private-pattern', /tag at commit/]],
    },
    {
      name: 'a different author',
      setup: (c) => {
        c.write('site/app.js', 'x\n');
        c.commit('Add a file', '--author=Pat Example <pat@example.com>');
      },
      expect: [['commit-identity', /author/]],
    },
    {
      name: 'a wrong committer',
      setup: (c) => {
        c.write('site/app.js', 'x\n');
        asOther(() => c.commit('Add a file'));
      },
      expect: [['commit-identity', /committer/]],
    },
    {
      name: 'a wrong tagger',
      setup: (c) => {
        simple(c);
        asOther(() => c.sh('tag', '-a', 'v-test', '-m', 'release'));
      },
      expect: [['tag-identity', /tag at commit/]],
    },
    {
      name: 'leak added in one commit and removed in the next',
      setup: (c) => {
        c.write('notes.txt', `${MARKER}\n`);
        c.commit('Add notes');
        fs.rmSync(path.join(c.repo, 'notes.txt'));
        c.commit('Remove notes');
      },
      expect: [['private-pattern', /file notes\.txt/]],
    },
    {
      name: 'leak only in a merge commit',
      setup: (c) => {
        c.sh('checkout', '-q', '-b', 'side');
        c.write('side.txt', 's\n');
        c.commit('Side');
        c.sh('checkout', '-q', 'v3-work');
        c.write('mine.txt', 'm\n');
        c.commit('Mine');
        c.sh('merge', '--no-ff', '--no-commit', 'side');
        c.write('evil.txt', `${MARKER}\n`);
        c.sh('add', '--all');
        c.sh('commit', '-q', '-m', 'Merge side');
      },
      expect: [['private-pattern', /file evil\.txt/]],
    },
    {
      name: 'a leak after a line that looks like a patch header',
      setup: (c) => {
        c.write('site/app.js', `++ /dev/null\n${MARKER}\n`);
        c.commit('Add a file');
      },
      expect: [['private-pattern', /file site\/app\.js/]],
    },
    {
      name: 'a stray PNG outside site/icons',
      setup: (c) => {
        c.write('site/icons/ok.png', PNG);
        c.write('site/stray.png', PNG);
        c.commit('Add images');
      },
      expect: [['image-outside-icons', /stray\.png/]],
    },
    {
      name: 'a PNG renamed to .bin',
      setup: (c) => {
        c.write('site/data.bin', PNG);
        c.commit('Add a file');
      },
      expect: [['image-outside-icons', /data\.bin/]],
    },
    {
      name: 'a JPEG renamed to .bin',
      setup: (c) => {
        c.write('site/data.bin', JPEG);
        c.commit('Add a file');
      },
      expect: [['image-outside-icons', /data\.bin/]],
    },
    {
      name: 'a GIF renamed to .bin',
      setup: (c) => {
        c.write('site/data.bin', GIF);
        c.commit('Add a file');
      },
      expect: [['image-outside-icons', /data\.bin/]],
    },
    {
      name: 'a WEBP renamed to .bin',
      setup: (c) => {
        c.write('site/data.bin', WEBP);
        c.commit('Add a file');
      },
      expect: [['image-outside-icons', /data\.bin/]],
    },
    {
      name: 'a HEIC or MP4 (ftyp) renamed to .bin',
      setup: (c) => {
        c.write('site/data.bin', FTYP);
        c.commit('Add a file');
      },
      expect: [['image-outside-icons', /data\.bin/]],
    },
    {
      name: 'a PNG renamed to .bin under site/Icons (wrong case is not the icons folder)',
      setup: (c) => {
        c.write('site/Icons/data.bin', PNG);
        c.commit('Add a file');
      },
      expect: [['image-outside-icons', /data\.bin/]],
    },
    {
      name: 'a .png under site/ICONS (wrong case is not the icons folder)',
      setup: (c) => {
        c.write('site/ICONS/stray.png', PNG);
        c.commit('Add a file');
      },
      expect: [['image-outside-icons', /stray\.png/]],
    },
    {
      name: 'a file object missing from the repository is reported',
      setup: (c) => {
        c.write('site/data.bin', 'made-up bytes for a blob that will be lost\n');
        c.commit('Add a file');
        const sha = c.sh('rev-parse', 'HEAD:site/data.bin');
        fs.rmSync(path.join(c.repo, '.git', 'objects', sha.slice(0, 2), sha.slice(2)));
      },
      // Older git prints two findings (the object and the diff content), newer git
      // only one. At least one must be printed, and nothing of any other kind.
      expect: [],
      expectAny: [['commit-unreadable', /data\.bin object is missing|^commit [0-9a-f]{7} content$/]],
    },
    {
      name: 'a submodule entry (gitlink) is a finding, not a missing object',
      setup: (c) => {
        c.sh('update-index', '--add', '--cacheinfo', `160000,${'1'.repeat(40)},vendor-sub`);
        c.sh('commit', '-q', '-m', 'Add a submodule');
      },
      expect: [['gitlink', /vendor-sub/]],
    },
    {
      name: 'a gitlink under site/icons is a finding too',
      setup: (c) => {
        c.sh('update-index', '--add', '--cacheinfo', `160000,${'1'.repeat(40)},site/icons/sub`);
        c.sh('commit', '-q', '-m', 'Add a submodule');
      },
      expect: [['gitlink', /site\/icons\/sub/]],
    },
    {
      name: 'a TIFF (little-endian II*) renamed to .bin',
      setup: (c) => {
        c.write('site/data.bin', TIFF_LE);
        c.commit('Add a file');
      },
      expect: [['image-outside-icons', /data\.bin/]],
    },
    {
      name: 'a TIFF (big-endian MM*) renamed to .bin',
      setup: (c) => {
        c.write('site/data.bin', TIFF_BE);
        c.commit('Add a file');
      },
      expect: [['image-outside-icons', /data\.bin/]],
    },
    {
      name: 'a BMP renamed to .bin',
      setup: (c) => {
        c.write('site/data.bin', BMP);
        c.commit('Add a file');
      },
      expect: [['image-outside-icons', /data\.bin/]],
    },
    {
      name: 'a PDF renamed to .bin',
      setup: (c) => {
        c.write('site/data.bin', PDF);
        c.commit('Add a file');
      },
      expect: [['image-outside-icons', /data\.bin/]],
    },
    {
      name: 'a PSD renamed to .bin',
      setup: (c) => {
        c.write('site/data.bin', PSD);
        c.commit('Add a file');
      },
      expect: [['image-outside-icons', /data\.bin/]],
    },
    {
      name: 'a ZIP renamed to .bin',
      setup: (c) => {
        c.write('site/data.bin', ZIP);
        c.commit('Add a file');
      },
      expect: [['image-outside-icons', /data\.bin/]],
    },
    {
      name: 'a gzip file renamed to .bin',
      setup: (c) => {
        c.write('site/data.bin', GZIP);
        c.commit('Add a file');
      },
      expect: [['image-outside-icons', /data\.bin/]],
    },
    {
      name: 'a 7z archive renamed to .bin',
      setup: (c) => {
        c.write('site/data.bin', SEVENZ);
        c.commit('Add a file');
      },
      expect: [['image-outside-icons', /data\.bin/]],
    },
    {
      name: 'a RAR archive renamed to .bin',
      setup: (c) => {
        c.write('site/data.bin', RAR);
        c.commit('Add a file');
      },
      expect: [['image-outside-icons', /data\.bin/]],
    },
    {
      name: 'an old Office file (.doc) renamed to .bin',
      setup: (c) => {
        c.write('site/data.bin', OLE);
        c.commit('Add a file');
      },
      expect: [['image-outside-icons', /data\.bin/]],
    },
    {
      name: 'a new symbolic link (mode 120000) is a finding',
      setup: (c) => {
        c.write('target.txt', 'made-up link target');
        const blob = c.sh('hash-object', '-w', 'target.txt');
        c.sh('update-index', '--add', '--cacheinfo', `120000,${blob},site/link-to-target`);
        c.sh('commit', '-q', '-m', 'Add a link');
      },
      expect: [['symlink', /site\/link-to-target/]],
    },
    {
      name: 'a regular file changed into a symbolic link is a finding',
      setup: (c) => {
        c.write('site/app.js', 'x\n');
        c.commit('Add a file');
        c.write('target.txt', 'made-up link target');
        const blob = c.sh('hash-object', '-w', 'target.txt');
        c.sh('update-index', '--cacheinfo', `120000,${blob},site/app.js`);
        c.sh('commit', '-q', '-m', 'Turn it into a link');
      },
      expect: [['symlink', /site\/app\.js/]],
    },
    {
      name: 'a real icon under its listed name passes (the real list)',
      opts: {},
      setup: (c) => {
        c.write('site/icons/icon-192.png', fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'site', 'icons', 'icon-192.png')));
        c.commit('Add an icon');
      },
      expect: [],
    },
    {
      name: 'an icon whose name is not on the list',
      setup: (c) => {
        c.write('site/icons/extra.png', PNG);
        c.commit('Add an icon');
      },
      expect: [['icon-not-listed', /extra\.png/]],
    },
    {
      name: 'a non-image file under site/icons',
      setup: (c) => {
        c.write('site/icons/notes.txt', 'hello\n');
        c.commit('Add a file');
      },
      expect: [['icon-not-listed', /notes\.txt/]],
    },
    {
      name: 'a listed icon name in a sub folder',
      setup: (c) => {
        c.write('site/icons/sub/ok.png', PNG);
        c.commit('Add an icon');
      },
      expect: [['icon-not-listed', /sub\/ok\.png/]],
    },
    {
      name: 'a listed icon with changed bytes',
      setup: (c) => {
        c.write('site/icons/ok.png', Buffer.concat([PNG, Buffer.from('eXIf')]));
        c.commit('Change an icon');
      },
      expect: [['icon-changed', /ok\.png/]],
    },
    {
      name: 'a listed icon changed in a later commit',
      setup: (c) => {
        c.write('site/icons/ok.png', PNG);
        c.commit('Add an icon');
        c.write('site/icons/ok.png', Buffer.concat([PNG, Buffer.from('tEXt')]));
        c.commit('Change the icon');
      },
      expect: [['icon-changed', /ok\.png/]],
    },
    {
      name: 'a PDF by extension',
      setup: (c) => {
        c.write('site/paper.pdf', 'not really a pdf\n');
        c.commit('Add a file');
      },
      expect: [['image-outside-icons', /paper\.pdf/]],
    },
    {
      name: 'a wrong local identity',
      setup: (c) => {
        simple(c);
        c.sh('config', 'user.email', 'pat@example.com');
      },
      expect: [['identity-config', /user\.email/]],
    },
    {
      name: 'identity only in a global file',
      setup: (c) => {
        simple(c);
        const dir = c.tmp();
        const file = path.join(dir, 'global.cfg');
        fs.writeFileSync(file, `[user]\n\tname = ${ALLOWED_NAME}\n\temail = ${ALLOWED_EMAIL}\n`);
        c.sh('config', '--unset', 'user.name');
        c.sh('config', '--unset', 'user.email');
        process.env.GIT_CONFIG_GLOBAL = file;
      },
      expect: [
        ['identity-config', /user\.name does not come from the local/],
        ['identity-config', /user\.email does not come from the local/],
      ],
    },
    {
      name: 'private network address in content',
      setup: (c) => {
        c.write('site/app.js', `const h = "${dot('192', '168', '4', '20')}";\n`);
        c.commit('Add a file');
      },
      expect: [['private-network-address', /site\/app\.js/]],
    },
    {
      name: 'tailnet IPv6 address in content',
      setup: (c) => {
        c.write('site/app.js', `const h = "${['fd7a', '115c', 'a1e0'].join(':')}:1::2";\n`);
        c.commit('Add a file');
      },
      expect: [['tailnet-address', /site\/app\.js/]],
    },
    {
      name: 'Windows user path in content',
      setup: (c) => {
        c.write('site/app.js', `// ${'C:'}${'\\'}${'Users'}${'\\'}pat\n`);
        c.commit('Add a file');
      },
      expect: [['windows-user-path', /site\/app\.js/]],
    },
    {
      name: 'URL-encoded Windows user path in content',
      setup: (c) => {
        c.write('site/app.js', `// ${'C:'}${'%5c'}${'Users'}${'%5C'}pat\n`);
        c.commit('Add a file');
      },
      expect: [['windows-user-path', /site\/app\.js/]],
    },
    {
      name: 'backup file name',
      setup: (c) => {
        c.write('chess-trainer-backup-1.json', '{}\n');
        c.commit('Add a file');
      },
      expect: [['backup-file-name', /backup/]],
    },
    {
      name: 'private file tracked',
      setup: (c) => {
        simple(c);
        c.sh('add', '-f', PRIVATE_REL);
      },
      expect: [['private-file-tracked', /_private/]],
    },
    {
      name: '_private/ not ignored',
      setup: (c) => {
        simple(c);
        c.write('.gitignore', '\n');
      },
      expect: [['private-folder-not-ignored', /_private/]],
    },
    {
      name: 'token in the origin URL',
      setup: (c) => {
        simple(c);
        c.sh('remote', 'set-url', 'origin', 'https://pat:abc@example.com/x.git');
      },
      expect: [['remote-url-credentials', /origin URL/]],
    },
    {
      name: 'token only in the push URL',
      setup: (c) => {
        simple(c);
        c.sh('config', 'remote.origin.pushurl', 'https://pat:abc@example.com/x.git');
      },
      expect: [['remote-url-credentials', /push URL/]],
    },
    {
      name: 'no origin/main and no origin/v3-work',
      setup: (c) => {
        simple(c);
        c.sh('update-ref', '-d', 'refs/remotes/origin/main');
      },
      expect: [['range-missing', /origin\/v3-work and no origin\/main|origin\/main/]],
    },
    {
      name: 'detached HEAD',
      setup: (c) => {
        simple(c);
        c.sh('checkout', '-q', '--detach');
      },
      expect: [['range-branch', /detached/]],
    },
    {
      name: 'a branch other than v3-work or main',
      setup: (c) => {
        c.sh('checkout', '-q', '-b', 'feature');
        simple(c);
      },
      expect: [['range-branch', /other than/]],
    },
    {
      name: 'HEAD on main with a leak that origin/v3-work already holds',
      setup: (c) => {
        c.sh('checkout', '-q', 'main');
        c.write('notes.txt', `${MARKER}\n`);
        c.commit('Add notes');
        c.sh('update-ref', 'refs/remotes/origin/v3-work', 'HEAD');
      },
      expect: [['private-pattern', /file notes\.txt/]],
    },
    {
      name: 'v3-work range starts at origin/v3-work when it exists',
      setup: (c) => {
        c.write('notes.txt', `${MARKER}\n`);
        c.commit('Add notes');
        c.sh('update-ref', 'refs/remotes/origin/v3-work', 'HEAD');
        c.write('site/app.js', 'x\n');
        c.commit('Add a file');
      },
      expect: [],
    },
  ];

  // Judges one case against the findings it got. expect: every entry required.
  // expectAny: at least one finding must match one of these entries.
  // Any finding that matches neither list is a problem.
  const judge = (tc, got) => {
    const any = tc.expectAny || [];
    const hit = (f, [cls, re]) => f.cls === cls && re.test(f.where);
    const problems = [];
    for (const [cls, re] of tc.expect) {
      if (!got.some((f) => hit(f, [cls, re]))) problems.push(`expected ${cls} was not printed`);
    }
    if (any.length && !got.some((f) => any.some((e) => hit(f, e)))) problems.push(`none of the expected ${any.map((e) => e[0]).join('/')} findings was printed`);
    for (const f of got) {
      if (!tc.expect.some((e) => hit(f, e)) && !any.some((e) => hit(f, e))) problems.push(`unexpected ${f.cls} | ${f.where}`);
    }
    return problems;
  };

  let failed = 0;
  let ran = 0;
  try {
    // Self-test of the self-test: the optional-finding rule must still fail when it should.
    const missingCase = cases.find((c) => c.name === 'a file object missing from the repository is reported');
    if (!missingCase) throw new Error('self-test of the self-test: the missing-object case was not found');
    const probe = { expect: [], expectAny: missingCase.expectAny };
    const f = (cls, where) => ({ cls, where });
    const probes = [
      ['one commit-unreadable finding passes', [f('commit-unreadable', 'data.bin object is missing')], true],
      ['two commit-unreadable findings pass', [f('commit-unreadable', 'data.bin object is missing'), f('commit-unreadable', 'commit 1234abc content')], true],
      ['zero findings fail', [], false],
      ['a finding of another kind alone fails', [f('gitlink', 'vendor-sub')], false],
      ['an extra finding of another kind fails', [f('commit-unreadable', 'commit 1234abc content'), f('gitlink', 'x')], false],
    ];
    for (const [label, findings, shouldPass] of probes) {
      if ((judge(probe, findings).length === 0) !== shouldPass) {
        failed++;
        console.log(`FAIL self-test of the self-test: ${label}`);
      }
    }
    for (const [index, tc] of cases.entries()) {
      if (index % parts !== part) continue;
      ran++;
      let result;
      try {
        result = fixture(tc.setup, tc.opts);
      } catch (e) {
        console.log(`FAIL ${tc.name}: the test setup broke (${e.message})`);
        failed++;
        continue;
      }
      const got = result.findings;
      const problems = judge(tc, got);
      if (problems.length) {
        failed++;
        const gotText = got.length ? got.map((f) => `${f.cls} | ${f.where}`).join('; ') : '0 findings';
        console.log(`FAIL ${tc.name}: ${problems.join('; ')} (got: ${gotText})`);
      } else {
        const why = got.length ? got.map((f) => `${f.cls} | ${f.where}`).join('; ') : '0 findings';
        console.log(`ok   ${tc.name}: ${why}`);
      }
    }
  } finally {
    for (const dir of [...created]) {
      try {
        safeRemove(dir, created);
      } catch {
        console.log('note: a temporary test folder could not be removed');
      }
    }
  }
  // failed, cases run, cases listed for this part, cases listed in all
  console.log(`PART-DONE ${failed} ${ran} ${cases.filter((_, i) => i % parts === part).length} ${cases.length}`);
  return failed;
}

// Splits the self-test over a few child processes so it stays fast.
const PART_LIMIT_MS = 5 * 60 * 1000; // one part takes well under a minute

// Runs one child process with a time limit. Resolves once, never rejects, and
// never waits past the limit: { out, code, error, timedOut }.
function runChild(cmd, args, limitMs) {
  return new Promise((resolve) => {
    let out = '';
    let error = null;
    let timedOut = false;
    let done = false;
    let timer = null;
    const finish = (code) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      resolve({ out, code, error, timedOut });
    };
    let child;
    try {
      child = spawn(cmd, args, { windowsHide: true });
    } catch (e) {
      error = e;
      finish(null);
      return;
    }
    timer = setTimeout(() => {
      timedOut = true;
      try {
        child.kill();
      } catch {
        /* the child is already gone */
      }
      finish(null);
    }, limitMs);
    child.on('error', (e) => {
      error = e;
      finish(null);
    });
    if (child.stdout) child.stdout.on('data', (d) => (out += d));
    if (child.stderr) child.stderr.on('data', (d) => (out += d));
    child.on('close', (code) => finish(code));
  });
}

// Turns each part's result into one summary. A part that did not start, ran
// out of time, printed no result line, or ran fewer cases than it listed is a
// failure; the cases run across all parts must equal the cases listed.
export function summarizeParts(results) {
  const problems = [];
  let failed = 0;
  let ran = 0;
  const totals = new Set();
  results.forEach((res, k) => {
    if (res.error) return problems.push(`part ${k}: could not start`);
    if (res.timedOut) return problems.push(`part ${k}: ran out of time`);
    const m = res.out.match(/^PART-DONE (\d+) (\d+) (\d+) (\d+)\s*$/m);
    if (!m) return problems.push(`part ${k}: ended without a result line`);
    const [f, r, listed, total] = m.slice(1).map(Number);
    failed += f;
    ran += r;
    totals.add(total);
    if (r !== listed) problems.push(`part ${k}: ran ${r} of the ${listed} cases it lists`);
    if (res.code !== 0 && f === 0) problems.push(`part ${k}: exited with code ${res.code} and no failed case`);
  });
  if (totals.size !== 1) problems.push('the parts disagree on how many cases are listed');
  else if (ran !== [...totals][0]) problems.push(`cases run (${ran}) do not equal cases listed (${[...totals][0]})`);
  return { failed: failed + problems.length, ran, problems };
}

// Proves the harness itself: a hung child is stopped, a child that cannot
// start is reported, and a short or lopsided run is a failure.
async function harnessChecks() {
  const lines = [];
  let bad = 0;
  const check = (ok, name) => {
    if (!ok) bad++;
    lines.push(`${ok ? 'ok  ' : 'FAIL'} harness: ${name}`);
  };
  const t0 = Date.now();
  const hung = await runChild(process.execPath, ['-e', 'setTimeout(() => {}, 4000)'], 400);
  check(hung.timedOut === true && Date.now() - t0 < 3500, 'a hung child is stopped at the time limit');
  const none = await runChild('chess-leakcheck-no-such-program', [], 3000);
  check(none.error !== null && none.timedOut === false, 'a child that cannot start is reported, not waited on');
  const part = (f, r, l, t, code = 0) => ({ out: `PART-DONE ${f} ${r} ${l} ${t}\n`, code, error: null, timedOut: false });
  const ok4 = [part(0, 3, 3, 12), part(0, 3, 3, 12), part(0, 3, 3, 12), part(0, 3, 3, 12)];
  check(summarizeParts(ok4).problems.length === 0 && summarizeParts(ok4).failed === 0, 'four complete parts pass');
  check(summarizeParts([...ok4.slice(0, 3), { out: 'crash\n', code: 1, error: null, timedOut: false }]).failed > 0, 'a part with no result line fails');
  check(summarizeParts([part(0, 2, 3, 12), ...ok4.slice(1)]).failed > 0, 'a part that ran fewer cases than it lists fails');
  check(summarizeParts([part(0, 2, 3, 12), part(0, 4, 3, 12), ...ok4.slice(2)]).failed > 0, 'a short part is not hidden by another part that ran extra');
  check(summarizeParts([part(0, 3, 3, 13), ...ok4.slice(1)]).failed > 0, 'parts that disagree on the case count fail');
  check(summarizeParts([part(0, 3, 3, 11), part(0, 3, 3, 11), part(0, 3, 3, 11), part(0, 3, 3, 11)]).failed > 0, 'cases run that do not equal cases listed fail');
  check(summarizeParts([...ok4.slice(0, 3), { ...ok4[3], timedOut: true }]).failed > 0, 'a part that ran out of time fails');
  check(summarizeParts([...ok4.slice(0, 3), { ...ok4[3], error: new Error('x') }]).failed > 0, 'a part that could not start fails');
  return { lines, bad };
}

async function selfTestAll() {
  const parts = 4;
  const started = Date.now();
  const file = fileURLToPath(import.meta.url);
  const results = await Promise.all(
    Array.from({ length: parts }, (_, k) => runChild(process.execPath, [file, `--self-test-part=${k}/${parts}`], PART_LIMIT_MS)),
  );
  for (const r of results) process.stdout.write(r.out.replace(/^PART-DONE .*\n?/m, ''));
  const sum = summarizeParts(results);
  for (const p of sum.problems) console.log(`FAIL harness: ${p}`);
  const h = await harnessChecks();
  for (const l of h.lines) console.log(l);
  const failed = sum.failed + h.bad;
  const secs = ((Date.now() - started) / 1000).toFixed(1);
  console.log(failed ? `self-test: ${failed} failed (${secs}s)` : `self-test: all ${sum.ran} cases and ${h.lines.length} harness checks passed (${secs}s)`);
  process.exit(failed ? 1 : 0);
}

// --------------------------------------------------------------------- main

function main() {
  const partArg = process.argv.find((a) => a.startsWith('--self-test-part='));
  if (partArg) {
    const [k, n] = partArg.slice('--self-test-part='.length).split('/').map(Number);
    process.exit(selfTest(k, n) === 0 ? 0 : 1);
  }
  if (process.argv.includes('--self-test')) {
    selfTestAll().catch(() => {
      console.log('self-test: the harness itself failed');
      process.exit(1);
    });
    return;
  }
  const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const when = stamp();
  const result = runCheck(repo);
  const text = render(result, when.text);
  process.stdout.write(text);
  const dir = path.join(repo, '_private');
  try {
    if (fs.existsSync(dir) && fs.statSync(dir).isDirectory()) {
      const out = path.join(dir, `leak-check-${when.file}.txt`);
      fs.writeFileSync(out, text);
      console.log(`saved: _private/leak-check-${when.file}.txt`);
    } else {
      console.log('not saved: _private/ does not exist');
    }
  } catch {
    console.log('not saved: could not write the output file');
  }
  process.exit(result.findings.length === 0 ? 0 : 1);
}

main();
