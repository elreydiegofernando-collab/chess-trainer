// Leak check: run before any push. Fails closed.
//
//   npm run leak-check            real check on this repo (never part of npm test)
//   node scripts/leak-check.mjs --self-test
//                                 plants each failure in a temporary repo and
//                                 proves the check catches it for its own reason
//
// Range: every commit in origin/v3-work..HEAD, or origin/main..HEAD when
// origin/v3-work does not exist yet (the first push of the work branch).
//
// What it scans, in every commit of the range: added file content, file names,
// the commit message, the author and committer, and tags that point into the
// range. It also fails when:
//   - _private/leak-patterns.txt is missing, empty or tracked, or _private/
//     is not git-ignored,
//   - the local identity is not the allowed handle and noreply address, or
//     does not come from the repo's own .git/config,
//   - the origin URL holds a user or a token,
//   - any image file is added or changed outside site/icons/.
//
// Private patterns (names, addresses, host names) live only in the git-ignored
// _private/leak-patterns.txt: one pattern per line, plain text, any case; blank
// lines and lines starting with # are skipped. This file holds only generic
// pattern classes. It prints the class and the file or commit, never the
// matched text. The same output goes to _private/leak-check-<date>-<time>.txt.
//
// The generic patterns below are written so this source does not match them,
// so no self-exemption is needed.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ALLOWED_NAME = 'elreydiegofernando-collab';
const ALLOWED_EMAIL = '346021737+elreydiegofernando-collab@users.noreply.github.com';
const PRIVATE_REL = '_private/leak-patterns.txt';
const FS = '\x1f';
const RS = '\x1e';

// Generic classes matched against text (content lines, messages, identities, tags).
const TEXT_CLASSES = [
  ['windows-user-path', /[A-Za-z]:[\\/]+Users[\\/]/i],
  ['windows-user-path', /\/[a-z]\/Users\//i],
  ['tailnet-host-name', /\.ts\.net/i],
  [
    'private-network-address',
    /(?<![\d.])(?:10\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01])|192\.168|100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7]))\.\d{1,3}\.\d{1,3}(?!\d|\.\d)/,
  ],
];
// Generic classes matched against file names only.
const NAME_CLASSES = [['backup-file-name', /(?:\.backup\.json|-backup[^/]*\.json)$/i]];
const IMAGE_EXT = /\.(?:png|jpe?g|gif|webp|bmp|tiff?|heic|heif|avif|svg|ico)$/i;
const ICONS_DIR = 'site/icons/';
const SECRET_URL = [/^[a-z][a-z0-9+.-]*:\/\/[^/]*@/i, /gh[pousr]_[A-Za-z0-9]{20,}/, /github_pat_/i];

function git(repo, args) {
  const r = spawnSync('git', ['-c', 'core.quotepath=false', ...args], {
    cwd: repo,
    encoding: 'utf8',
    maxBuffer: 1024 * 1024 * 1024,
    windowsHide: true,
  });
  return { ok: r.status === 0, status: r.status, out: r.stdout || '', err: r.stderr || '' };
}

function readPatterns(file) {
  const text = fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '');
  const out = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    out.push(line.toLowerCase());
  }
  return out;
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

// Runs every check on `repo`. Returns { findings, info, rangeText, commitCount }.
export function runCheck(repo) {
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
      patterns = readPatterns(pfile);
      if (patterns.length === 0) add('private-file-empty', PRIVATE_REL);
    }
    const tracked = git(repo, ['ls-files', '-z', '--', '_private']);
    if (!tracked.ok || tracked.out.length > 0) add('private-file-tracked', '_private/');
    if (git(repo, ['check-ignore', '-q', '--no-index', '_private/']).status !== 0) add('private-folder-not-ignored', '_private/');

    const textHits = (text) => {
      const lower = text.toLowerCase();
      const hits = new Set();
      if (patterns.some((p) => lower.includes(p))) hits.add('private-pattern');
      for (const [cls, re] of TEXT_CLASSES) if (re.test(text)) hits.add(cls);
      return hits;
    };
    const pathLabel = (p) => (textHits(p).size > 0 ? '(path hidden)' : p);

    // 2. Local identity.
    for (const [key, want] of [
      ['user.name', ALLOWED_NAME],
      ['user.email', ALLOWED_EMAIL],
    ]) {
      const r = git(repo, ['config', '--show-origin', '--get', key]);
      const line = r.out.split('\n')[0].replace(/\r$/, '');
      const tab = line.indexOf('\t');
      if (!r.ok || tab < 0) {
        add('identity-config', `${key} is not set`);
        continue;
      }
      const origin = line.slice(0, tab);
      const value = line.slice(tab + 1);
      if (!/^file:(?:.*[\\/])?\.git[\\/]config$/.test(origin)) add('identity-config', `${key} does not come from the local .git/config`);
      else if (value !== want) add('identity-config', `${key} is not the allowed value`);
    }

    // 3. Remote URL.
    const remote = git(repo, ['remote', 'get-url', 'origin']);
    const url = remote.out.trim();
    if (!remote.ok || !url) add('remote-url', 'origin is not set');
    else if (SECRET_URL.some((re) => re.test(url))) add('remote-url-credentials', 'origin URL holds a user or token');

    // 4. Range.
    let base = null;
    for (const name of ['v3-work', 'main']) {
      if (git(repo, ['rev-parse', '--verify', '-q', `refs/remotes/origin/${name}`]).ok) {
        base = name;
        break;
      }
    }
    if (!base) {
      add('range-missing', 'no origin/v3-work and no origin/main');
    } else {
      const range = `refs/remotes/origin/${base}..HEAD`;
      rangeText = `origin/${base}..HEAD`;
      const log = git(repo, ['log', range, `--format=%H${FS}%an${FS}%ae${FS}%cn${FS}%ce${FS}%B${RS}`]);
      if (!log.ok) {
        add('range-unreadable', rangeText);
      } else {
        const commits = [];
        for (const rec of log.out.split(RS)) {
          const t = rec.replace(/^\n+/, '');
          if (!t) continue;
          const [h, an, ae, cn, ce, body] = t.split(FS);
          commits.push({ h, an, ae, cn, ce, body: body || '' });
        }
        commitCount = commits.length;
        const inRange = new Set(commits.map((c) => c.h));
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
          const ns = git(repo, ['diff-tree', '--root', '-r', '-m', '--no-renames', '--no-commit-id', '-z', '--name-status', c.h]);
          if (!ns.ok) {
            add('commit-unreadable', `commit ${short} file names`);
          } else {
            const tok = ns.out.split('\0');
            for (let i = 0; i + 1 < tok.length; i += 2) {
              const status = tok[i].replace(/^\n+/, '');
              const p = tok[i + 1];
              if (!status || !p) continue;
              const label = pathLabel(p);
              for (const cls of textHits(p)) add(cls, `commit ${short} file name ${label === '(path hidden)' ? label : p}`);
              if (p.startsWith('_private/')) add('private-folder-in-range', `commit ${short} ${label}`);
              if (status[0] !== 'D') {
                for (const [cls, re] of NAME_CLASSES) if (re.test(p)) add(cls, `commit ${short} ${label}`);
                if (IMAGE_EXT.test(p) && !p.toLowerCase().startsWith(ICONS_DIR)) add('image-outside-icons', `commit ${short} ${label}`);
              }
            }
          }
          // Added content, per file.
          const d = git(repo, ['diff-tree', '-p', '--root', '-m', '--no-renames', '--no-commit-id', '--text', '--no-ext-diff', '--no-textconv', '-U0', c.h]);
          if (!d.ok) {
            add('commit-unreadable', `commit ${short} content`);
          } else {
            let cur = null;
            for (const line of d.out.split('\n')) {
              if (line.startsWith('diff --git ')) {
                cur = null;
              } else if (line.startsWith('+++ ')) {
                const p = line.slice(4).replace(/\r$/, '').replace(/\t$/, '');
                cur = p === '/dev/null' ? null : p.replace(/^b\//, '');
              } else if (cur && line.startsWith('+')) {
                for (const cls of textHits(line.slice(1))) add(cls, `commit ${short} file ${pathLabel(cur)}`);
              }
            }
          }
        }
        // Tags that point into the range.
        const tags = git(repo, [
          'for-each-ref',
          '--format=%(objectname)%1f%(*objectname)%1f%(taggername)%1f%(taggeremail)%1f%(refname:short)%1f%(contents)%1e',
          'refs/tags',
        ]);
        if (!tags.ok) {
          add('tags-unreadable', 'refs/tags');
        } else {
          for (const rec of tags.out.split(RS)) {
            const t = rec.replace(/^\n+/, '');
            if (!t) continue;
            const [obj, peeled, tn, te, ref, contents] = t.split(FS);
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
    const ls = git(repo, ['ls-files', '-z']);
    if (ls.ok) {
      for (const p of ls.out.split('\0')) {
        if (p && IMAGE_EXT.test(p) && !p.toLowerCase().startsWith(ICONS_DIR)) info.push(`tracked image outside site/icons/: ${p}`);
      }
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

function selfTest() {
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

  // Builds a made-up repo: base commit on main, a local bare repo as origin,
  // the allowed identity in the local config, and a work branch.
  function fixture(setup) {
    const repo = mk();
    const bare = mk();
    sh(bare, 'init', '--bare', '-b', 'main');
    sh(repo, 'init', '-b', 'main');
    // Written straight into the made-up repo's own config file (saves process starts).
    const config = [
      '[user]',
      `	name = ${ALLOWED_NAME}`,
      `	email = ${ALLOWED_EMAIL}`,
      '[commit]',
      '	gpgsign = false',
      '[remote "origin"]',
      `	url = ${bare.split(path.sep).join('/')}`,
      '	fetch = +refs/heads/*:refs/remotes/origin/*',
      '',
    ].join('\n');
    fs.appendFileSync(path.join(repo, '.git', 'config'), config);
    const write = (rel, content) => {
      const full = path.join(repo, ...rel.split('/'));
      fs.mkdirSync(path.dirname(full), { recursive: true });
      fs.writeFileSync(full, content);
    };
    const commit = (msg, ...extra) => {
      sh(repo, 'add', '--all');
      sh(repo, 'commit', '-q', ...extra, '-m', msg);
    };
    write('.gitignore', '_private/\n');
    write('README.md', 'Made-up example repo.\n');
    commit('base');
    sh(repo, 'update-ref', 'refs/remotes/origin/main', 'HEAD');
    sh(repo, 'checkout', '-q', '-b', 'v3-work');
    write(PRIVATE_REL, `# made-up patterns for the self-test\n${MARKER}\n`);
    const ctx = { repo, sh, write, commit };
    setup(ctx);
    return runCheck(repo);
  }

  const cases = [
    {
      name: 'clean tree passes',
      setup: (c) => {
        c.write('site/icons/ok.png', 'png-bytes');
        c.write('site/app.js', 'export const a = 1;\n');
        c.commit('Add a harmless file');
      },
      expect: [],
    },
    {
      name: 'missing private file',
      setup: (c) => {
        fs.rmSync(path.join(c.repo, ...PRIVATE_REL.split('/')));
        c.write('site/app.js', 'x\n');
        c.commit('Add a file');
      },
      expect: [['private-file-missing', /leak-patterns/]],
    },
    {
      name: 'empty private file',
      setup: (c) => {
        c.write(PRIVATE_REL, '# only a comment\n\n');
        c.write('site/app.js', 'x\n');
        c.commit('Add a file');
      },
      expect: [['private-file-empty', /leak-patterns/]],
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
      name: 'private pattern in a commit message',
      setup: (c) => {
        c.write('site/app.js', 'x\n');
        c.commit(`Fix the ${MARKER} thing`);
      },
      expect: [['private-pattern', /message/]],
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
      name: 'a stray PNG outside site/icons',
      setup: (c) => {
        c.write('site/icons/ok.png', 'png-bytes');
        c.write('site/stray.png', 'png-bytes');
        c.commit('Add images');
      },
      expect: [['image-outside-icons', /stray\.png/]],
    },
    {
      name: 'a wrong local identity',
      setup: (c) => {
        c.write('site/app.js', 'x\n');
        c.commit('Add a file');
        sh(c.repo, 'config', 'user.email', 'pat@example.com');
      },
      expect: [['identity-config', /user\.email/]],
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
      name: 'Windows user path in content',
      setup: (c) => {
        c.write('site/app.js', `// ${'C:'}${'\\'}${'Users'}${'\\'}pat\n`);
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
      name: 'private pattern in a tag',
      setup: (c) => {
        c.write('site/app.js', 'x\n');
        c.commit('Add a file');
        sh(c.repo, 'tag', '-a', 'v-test', '-m', `release ${MARKER}`);
      },
      expect: [['private-pattern', /tag at commit/]],
    },
    {
      name: 'private file tracked',
      setup: (c) => {
        c.write('site/app.js', 'x\n');
        c.commit('Add a file');
        sh(c.repo, 'add', '-f', PRIVATE_REL);
      },
      expect: [['private-file-tracked', /_private/]],
    },
    {
      name: 'token in the origin URL',
      setup: (c) => {
        c.write('site/app.js', 'x\n');
        c.commit('Add a file');
        sh(c.repo, 'remote', 'set-url', 'origin', 'https://pat:abc@example.com/x.git');
      },
      expect: [['remote-url-credentials', /origin/]],
    },
  ];

  let failed = 0;
  const started = Date.now();
  try {
    for (const tc of cases) {
      let result;
      try {
        result = fixture(tc.setup);
      } catch (e) {
        console.log(`FAIL ${tc.name}: the test setup broke (${e.message})`);
        failed++;
        continue;
      }
      const got = result.findings;
      const problems = [];
      for (const [cls, re] of tc.expect) {
        if (!got.some((f) => f.cls === cls && re.test(f.where))) problems.push(`expected ${cls} was not printed`);
      }
      for (const f of got) {
        if (!tc.expect.some(([cls, re]) => f.cls === cls && re.test(f.where))) problems.push(`unexpected ${f.cls} | ${f.where}`);
      }
      if (problems.length) {
        failed++;
        console.log(`FAIL ${tc.name}: ${problems.join('; ')}`);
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
  const secs = ((Date.now() - started) / 1000).toFixed(1);
  console.log(failed ? `self-test: ${failed} failed (${secs}s)` : `self-test: all ${cases.length} cases passed (${secs}s)`);
  return failed === 0;
}

// --------------------------------------------------------------------- main

function main() {
  if (process.argv.includes('--self-test')) {
    process.exit(selfTest() ? 0 : 1);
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
