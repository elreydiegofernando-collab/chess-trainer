// Workflow check: reads .github/workflows/deploy.yml and fails unless the
// security shape of the release pipeline holds. Run by `npm run check`.
//
//   node scripts/check-workflow.mjs               check the real workflow
//   node scripts/check-workflow.mjs --self-test   plant each bad file in
//                                                 test/fixtures/workflows/ and
//                                                 prove each fails for its own reason
//
// No YAML package is used (no new packages at all). A small strict reader
// handles only the subset of YAML the workflow uses. Anything outside that
// subset (anchors, aliases, merge keys, tags, several documents, tabs, other
// flow collections, quoted keys, folded text and so on) is a failing finding:
// the check fails closed, never open.
//
// What is read (the subset):
//   - block mappings and block lists, spaces only, one key per line
//   - plain, 'single quoted' and "double quoted" scalars (no escapes)
//   - the flow forms {} , [a, b] and { key: value, key: value } with plain items
//   - literal text blocks started with | or |-
//   - comments
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MAX_CHARS = 100000;
const MAX_LINES = 2000;
const MAX_DEPTH = 12;

export class YamlSubsetError extends Error {}

// ------------------------------------------------------------------- reader

const KEY = /^([A-Za-z0-9_][A-Za-z0-9_.-]*):(?:[ ]+(.*))?$/;
const DASH = /^-(?:\s|$)/;

export function parseYaml(text) {
  if (typeof text !== 'string') throw new YamlSubsetError('the file is not text');
  if (text.length > MAX_CHARS) throw new YamlSubsetError('the file is too large');
  if (text.charCodeAt(0) === 0xfeff) throw new YamlSubsetError('a byte order mark is not read');
  if (text.includes('\t')) throw new YamlSubsetError('a tab character is not read');
  const norm = text.replace(/\r\n/g, '\n');
  if (/[\x00-\x09\x0b-\x1f\x7f]/.test(norm)) throw new YamlSubsetError('a control character is not read');
  const raw = norm.split('\n');
  if (raw.length > MAX_LINES) throw new YamlSubsetError('the file has too many lines');

  const lines = raw.map((s, i) => {
    const m = /^( *)(.*)$/.exec(s);
    const body = m[2].replace(/\s+$/, '');
    return { n: i + 1, indent: m[1].length, text: body, raw: s, skip: body === '' || body.startsWith('#') };
  });
  for (const l of lines) {
    if (l.indent === 0 && /^(---|\.\.\.)(\s|$)/.test(l.text)) fail(l, 'a document marker (more than one document) is not read');
    if (l.indent === 0 && l.text.startsWith('%')) fail(l, 'a directive is not read');
  }

  let pos = 0;
  const sig = () => {
    while (pos < lines.length && lines[pos].skip) pos++;
    return pos < lines.length ? lines[pos] : null;
  };

  function fail(line, msg) {
    throw new YamlSubsetError(`line ${line.n}: ${msg}`);
  }

  function assertTail(tail, line) {
    if (!(tail.trim() === '' || /^\s+#/.test(tail))) fail(line, 'text after a quoted value');
  }

  function parseScalar(s, line) {
    if (s[0] === "'") {
      let i = 1;
      let val = '';
      for (;;) {
        if (i >= s.length) fail(line, 'a quote is not closed');
        const c = s[i];
        if (c === "'") {
          if (s[i + 1] === "'") {
            val += "'";
            i += 2;
            continue;
          }
          i++;
          break;
        }
        val += c;
        i++;
      }
      assertTail(s.slice(i), line);
      return val;
    }
    if (s[0] === '"') {
      const end = s.indexOf('"', 1);
      if (end < 0) fail(line, 'a quote is not closed');
      const val = s.slice(1, end);
      if (val.includes('\\')) fail(line, 'an escape inside double quotes is not read');
      assertTail(s.slice(end + 1), line);
      return val;
    }
    let v = s;
    const c = v.search(/\s#/);
    if (c >= 0) v = v.slice(0, c);
    v = v.trim();
    if (v === '') fail(line, 'an empty value');
    if (/^[&*!|>%@`]/.test(v)) fail(line, 'an anchor, alias, tag, folded text or special start is not read');
    if (/^[-?:](\s|$)/.test(v)) fail(line, 'a list or key marker inside a value is not read');
    if (/:(\s|$)/.test(v)) fail(line, 'a second key on one line is not read');
    return v;
  }

  const FLOW_ITEM = /^[A-Za-z0-9_.\/-]+$/;
  const FLOW_QUOTED = /^'([^',\[\]{}]*)'$/;
  function flowItem(item, line) {
    if (FLOW_ITEM.test(item)) return item;
    const q = FLOW_QUOTED.exec(item);
    if (q) return q[1];
    return fail(line, 'this item inside [ ] or { } is not read');
  }

  function parseFlowSeq(rest, line) {
    const end = rest.indexOf(']');
    if (end < 0) fail(line, 'a [ list is not closed on its line');
    assertFlowTail(rest.slice(end + 1), line);
    const inner = rest.slice(1, end).trim();
    if (inner === '') return [];
    return inner.split(',').map((s) => flowItem(s.trim(), line));
  }

  function parseFlowMap(rest, line) {
    const end = rest.indexOf('}');
    if (end < 0) fail(line, 'a { map is not closed on its line');
    assertFlowTail(rest.slice(end + 1), line);
    const inner = rest.slice(1, end).trim();
    const out = Object.create(null);
    if (inner === '') return out;
    for (const part of inner.split(',')) {
      const m = /^([A-Za-z0-9_-]+):\s+(.+)$/.exec(part.trim());
      if (!m) fail(line, 'this pair inside { } is not read');
      if (m[1] in out) fail(line, 'a key is repeated');
      out[m[1]] = flowItem(m[2].trim(), line);
    }
    return out;
  }

  function assertFlowTail(tail, line) {
    if (!(tail.trim() === '' || /^\s+#/.test(tail))) fail(line, 'text after a [ ] or { } value');
  }

  function parseLiteral(header, indent) {
    const keep = !header.startsWith('|-');
    const body = [];
    let blockIndent = -1;
    while (pos < lines.length) {
      const l = lines[pos];
      if (l.text === '') {
        body.push('');
        pos++;
        continue;
      }
      if (l.indent <= indent) break;
      if (blockIndent < 0) blockIndent = l.indent;
      if (l.indent < blockIndent) fail(l, 'inconsistent indentation in a text block');
      body.push(l.raw.slice(blockIndent).replace(/\s+$/, ''));
      pos++;
    }
    while (body.length && body[body.length - 1] === '') body.pop();
    return body.length === 0 ? '' : body.join('\n') + (keep ? '\n' : '');
  }

  function parseValue(rest, line, indent, depth) {
    if (rest === '' || rest.startsWith('#')) {
      const nx = sig();
      if (nx && nx.indent > indent) return parseBlock(nx.indent, depth + 1);
      return null;
    }
    if (/^\|-?(\s+#.*)?$/.test(rest)) return parseLiteral(rest, indent);
    if (rest[0] === '[') return parseFlowSeq(rest, line);
    if (rest[0] === '{') return parseFlowMap(rest, line);
    return parseScalar(rest, line);
  }

  function parseBlock(indent, depth) {
    if (depth > MAX_DEPTH) throw new YamlSubsetError('the file is nested too deeply');
    const first = sig();
    if (DASH.test(first.text)) return parseSeq(indent, depth);
    return parseMap(indent, depth);
  }

  function parseMap(indent, depth) {
    const out = Object.create(null);
    for (;;) {
      const line = sig();
      if (!line || line.indent < indent) return out;
      if (line.indent > indent) fail(line, 'unexpected indentation');
      if (DASH.test(line.text)) fail(line, 'a list item where a key was expected');
      const m = KEY.exec(line.text);
      if (!m) fail(line, 'this key is not read (merge keys, quoted keys and other forms are refused)');
      const key = m[1];
      if (key in out) fail(line, 'a key is repeated');
      const rest = (m[2] === undefined ? '' : m[2]).trim();
      pos++;
      out[key] = parseValue(rest, line, indent, depth);
    }
  }

  function parseSeq(indent, depth) {
    const out = [];
    for (;;) {
      const line = sig();
      if (!line || line.indent < indent) return out;
      if (line.indent > indent) fail(line, 'unexpected indentation');
      if (!DASH.test(line.text)) fail(line, 'a key inside a list at the same indent');
      const after = line.text.slice(1);
      const spaces = after.length - after.trimStart().length;
      const rest = after.trim();
      if (rest !== '' && !rest.startsWith('#') && KEY.test(rest)) {
        const at = indent + 1 + spaces;
        lines[pos] = { ...line, indent: at, text: rest, skip: false };
        out.push(parseMap(at, depth + 1));
      } else {
        pos++;
        out.push(parseValue(rest, line, indent, depth));
      }
    }
  }

  const first = sig();
  if (!first) throw new YamlSubsetError('the file is empty');
  if (first.indent !== 0) fail(first, 'the first line is indented');
  const doc = parseBlock(0, 0);
  const left = sig();
  if (left) fail(left, 'unexpected text after the document');
  if (!isObj(doc)) throw new YamlSubsetError('the top level must be a mapping');
  return doc;
}

// ------------------------------------------------------------------- rules

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const sameSet = (a, b) => a.length === b.length && [...a].sort().join('\n') === [...b].sort().join('\n');

export const RULES = [
  'yaml-subset',
  'permissions-top',
  'job-set',
  'contents-read',
  'write-only-deploy',
  'deploy-permissions',
  'uses-pinned',
  'uses-comment',
  'action-allowlist',
  'checkout-persist-credentials',
  'npm-ci-ignore-scripts',
  'no-risky-trigger',
  'no-secrets',
  'no-expression-in-run',
  'trigger-set',
  'branch-trigger',
  'dispatch-inputs',
  'deploy-needs',
  'deploy-if',
  'deploy-environment',
  'deploy-steps',
  'concurrency',
  'artifact-main-only',
  'timeout-minutes',
  'setup-node-no-cache',
  'test-job-steps',
  'scripts-called-by-name',
];

const PIN = /^actions\/([A-Za-z0-9._-]+)@[0-9a-f]{40}$/;
const ALLOWED_ACTIONS = ['checkout', 'setup-node', 'upload-pages-artifact', 'deploy-pages'];
const MAIN_IF = "github.ref == 'refs/heads/main'";
const JOBS = ['test', 'build', 'deploy'];

function normIf(v) {
  if (typeof v !== 'string') return null;
  const t = v.trim();
  const m = /^\$\{\{\s*(.*?)\s*\}\}$/.exec(t);
  return m ? m[1] : t;
}

// Splits a shell `run` text into its commands (continuation lines joined).
function commandsOf(run) {
  const joined = String(run).replace(/\\\n/g, ' ');
  const out = [];
  for (const line of joined.split('\n')) {
    const t = line.trim();
    if (!t || t.startsWith('#')) continue;
    for (const c of t.split(/\s*(?:&&|\|\||;)\s*/)) if (c) out.push(c.trim());
  }
  return out;
}

function walk(node, visit, keyName = null) {
  visit(node, keyName);
  if (Array.isArray(node)) for (const v of node) walk(v, visit, null);
  else if (isObj(node)) for (const [k, v] of Object.entries(node)) walk(v, visit, k);
}

// Returns an array of { rule, msg }. `pkg` is the parsed package.json.
export function checkWorkflowText(text, pkg) {
  const findings = [];
  const add = (rule, msg) => findings.push({ rule, msg });
  let doc;
  try {
    doc = parseYaml(text);
  } catch (e) {
    add('yaml-subset', e instanceof YamlSubsetError ? e.message : 'the file could not be read');
    return findings;
  }

  const codeText = text
    .split(/\r?\n/)
    .filter((l) => !l.trim().startsWith('#'))
    .join('\n');
  if (/\b(pull_request_target|workflow_run)\b/.test(codeText)) add('no-risky-trigger', 'pull_request_target or workflow_run appears');
  if (/\bsecrets\b/i.test(codeText)) add('no-secrets', 'the word "secrets" appears (no secret is used)');

  // Triggers.
  const on = doc.on;
  const risky = ['pull_request_target', 'workflow_run'];
  if (!isObj(on)) {
    add('trigger-set', 'on: must be a mapping holding push and workflow_dispatch');
  } else {
    const names = Object.keys(on);
    const others = names.filter((n) => n !== 'push' && n !== 'workflow_dispatch' && !risky.includes(n));
    if (!names.includes('push') || !names.includes('workflow_dispatch') || others.length) {
      add('trigger-set', 'the triggers must be exactly push and workflow_dispatch');
    }
    if (names.includes('push')) {
      const push = on.push;
      const b = isObj(push) ? push.branches : undefined;
      const exact = isObj(push) && Object.keys(push).join() === 'branches' && Array.isArray(b) && sameSet(b, ['main', 'v3-work']);
      if (!exact) add('branch-trigger', 'push must list exactly the branches main and v3-work, with nothing else');
    }
    if (names.includes('workflow_dispatch')) {
      const wd = on.workflow_dispatch;
      if (!(wd === null || (isObj(wd) && Object.keys(wd).length === 0))) add('dispatch-inputs', 'workflow_dispatch must have no inputs');
    }
  }

  // Top-level permissions.
  if (!(isObj(doc.permissions) && Object.keys(doc.permissions).length === 0)) add('permissions-top', 'the top-level permissions must be exactly {}');

  // concurrency belongs on the deploy job only.
  if ('concurrency' in doc) add('concurrency', 'concurrency must be on the deploy job only');

  // Jobs.
  const jobs = isObj(doc.jobs) ? doc.jobs : null;
  if (!jobs || !sameSet(Object.keys(jobs), JOBS)) {
    add('job-set', 'the jobs must be exactly test, build and deploy');
  }
  const jobList = jobs ? Object.entries(jobs).filter(([, j]) => isObj(j)) : [];
  if (jobs && jobList.length !== Object.keys(jobs).length) add('job-set', 'a job is not a mapping');

  const allSteps = [];
  for (const [name, job] of jobList) {
    const steps = Array.isArray(job.steps) ? job.steps.filter(isObj) : [];
    if (!Array.isArray(job.steps) || steps.length !== job.steps.length) add('job-set', `job ${name} has no readable steps`);
    for (const s of steps) allSteps.push({ job: name, step: s });

    // Timeout.
    const t = job['timeout-minutes'];
    if (!(typeof t === 'string' && /^[1-9]\d?$/.test(t) && Number(t) <= 60)) add('timeout-minutes', `job ${name} needs timeout-minutes (1 to 60)`);

    // Permissions.
    const perms = job.permissions;
    if (name !== 'deploy') {
      if (!isObj(perms)) add('write-only-deploy', `job ${name} must set permissions as a mapping`);
      else if (Object.values(perms).some((v) => v !== 'read' && v !== 'none')) add('write-only-deploy', `job ${name} holds a write permission`);
      if (['test', 'build'].includes(name) && !(isObj(perms) && perms.contents === 'read')) add('contents-read', `job ${name} needs contents: read`);
    } else {
      const ok = isObj(perms) && sameSet(Object.keys(perms), ['pages', 'id-token']) && perms.pages === 'write' && perms['id-token'] === 'write';
      if (!ok) add('deploy-permissions', 'deploy must hold exactly pages: write and id-token: write');
    }

    // Concurrency.
    if (name === 'deploy') {
      const c = job.concurrency;
      const ok = isObj(c) && sameSet(Object.keys(c), ['group', 'cancel-in-progress']) && c.group === 'pages' && c['cancel-in-progress'] === 'false';
      if (!ok) add('concurrency', 'deploy needs concurrency group pages with cancel-in-progress: false');
    } else if ('concurrency' in job) {
      add('concurrency', `job ${name} must not set concurrency`);
    }

    if ('uses' in job) add('uses-pinned', `job ${name} calls a reusable workflow`);
  }

  // Every `uses` anywhere is pinned, listed, and carries its version in a comment.
  walk(doc, (node, key) => {
    if (key === 'uses') {
      const m = typeof node === 'string' ? PIN.exec(node) : null;
      if (!m) add('uses-pinned', 'a uses value is not actions/<name>@<40 hex>');
      else if (!ALLOWED_ACTIONS.includes(m[1])) add('action-allowlist', `action ${m[1]} is not on the list`);
    }
  });
  for (const l of codeText.split('\n')) {
    if (/^\s*(?:-\s+)?uses:/.test(l) && !/#\s*v\d+\.\d+\.\d+\s*$/.test(l)) add('uses-comment', 'a uses line has no # vX.Y.Z version comment');
  }

  // Step-level rules.
  const runsByJob = { test: [], build: [], deploy: [] };
  for (const { job, step } of allSteps) {
    const uses = typeof step.uses === 'string' ? step.uses : '';
    const withs = isObj(step.with) ? step.with : {};
    if (uses.startsWith('actions/checkout@') && withs['persist-credentials'] !== 'false') {
      add('checkout-persist-credentials', `a checkout in ${job} needs persist-credentials: false`);
    }
    if (uses.startsWith('actions/setup-node@') && ('cache' in withs || 'cache-dependency-path' in withs)) {
      add('setup-node-no-cache', 'setup-node must not use a cache');
    }
    if (step.run !== undefined) {
      const run = typeof step.run === 'string' ? step.run : '';
      if (typeof step.run !== 'string') add('no-expression-in-run', `a run value in ${job} is not text`);
      if (run.includes('${{')) add('no-expression-in-run', `a run step in ${job} uses a \${{ }} expression`);
      const cmds = commandsOf(run);
      if (runsByJob[job]) runsByJob[job].push(...cmds);
      for (const c of cmds) {
        if (/(?:^|\s)npm\s+(?:ci|clean-install|install-clean)(?:\s|$)/.test(c)) {
          if (!/(?:^|\s)--ignore-scripts(?:\s|$)/.test(c)) add('npm-ci-ignore-scripts', 'an npm ci has no --ignore-scripts');
        } else if (/(?:^|\s)npm\s+(?:install|i|add|update|up|upgrade)(?:\s|$)/.test(c)) {
          add('npm-ci-ignore-scripts', 'npm install is not allowed; use npm ci --ignore-scripts');
        }
      }
    }
  }

  // The test job runs the tests and the checks, and every content or openings script by name.
  const testCmds = runsByJob.test;
  const at = (c) => testCmds.indexOf(c);
  if (!(at('npm test') >= 0 && at('npm run check') >= 0 && testCmds.some((c) => /^npm\s+ci\b/.test(c)))) {
    add('test-job-steps', 'the test job must run npm ci, npm test and npm run check');
  }
  const scripts = pkg && isObj(pkg.scripts) ? Object.keys(pkg.scripts) : [];
  for (const s of scripts) {
    if (/^(content|openings)(:.*)?$/.test(s) && !testCmds.includes(`npm run ${s}`)) {
      add('scripts-called-by-name', `the test job does not call npm run ${s}`);
    }
  }

  // The deploy job: after both others, on main only, one step, the environment.
  const deploy = jobs && isObj(jobs.deploy) ? jobs.deploy : null;
  if (deploy) {
    const needs = deploy.needs;
    if (!(Array.isArray(needs) && sameSet(needs, ['test', 'build']))) add('deploy-needs', 'deploy needs: [test, build]');
    if (normIf(deploy.if) !== MAIN_IF) add('deploy-if', "deploy must run only when github.ref == 'refs/heads/main'");
    const env = deploy.environment;
    const envName = typeof env === 'string' ? env : isObj(env) ? env.name : null;
    if (envName !== 'github-pages') add('deploy-environment', 'deploy must use the github-pages environment');
    const steps = Array.isArray(deploy.steps) ? deploy.steps : [];
    const only = steps.length === 1 && isObj(steps[0]) && typeof steps[0].uses === 'string' && steps[0].uses.startsWith('actions/deploy-pages@') && !('run' in steps[0]);
    if (!only) add('deploy-steps', 'deploy must hold one step, actions/deploy-pages');
  }

  // The Pages artifact is uploaded only on main, and only by build.
  const uploads = allSteps.filter(({ step }) => typeof step.uses === 'string' && step.uses.startsWith('actions/upload-pages-artifact@'));
  const uploadOk = uploads.length === 1 && uploads[0].job === 'build' && normIf(uploads[0].step.if) === MAIN_IF;
  if (!uploadOk) add('artifact-main-only', "the build job must upload the Pages artifact once, only when github.ref == 'refs/heads/main'");

  // One finding per rule and message.
  const seen = new Set();
  return findings.filter((f) => {
    const k = `${f.rule}\t${f.msg}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

// Checks the workflow folder: only deploy.yml may be there, and it must pass.
export function checkWorkflowDir(dir, pkg) {
  const findings = [];
  let names = [];
  try {
    names = fs.readdirSync(dir);
  } catch {
    return [{ rule: 'yaml-subset', msg: 'the workflow folder could not be read' }];
  }
  if (!names.includes('deploy.yml')) findings.push({ rule: 'yaml-subset', msg: 'deploy.yml is missing' });
  for (const n of names) {
    if (n !== 'deploy.yml') findings.push({ rule: 'yaml-subset', msg: `another file is in the workflow folder (${n}); only deploy.yml is allowed` });
  }
  if (names.includes('deploy.yml')) {
    let text;
    try {
      text = fs.readFileSync(path.join(dir, 'deploy.yml'), 'utf8');
    } catch {
      return [...findings, { rule: 'yaml-subset', msg: 'deploy.yml could not be read' }];
    }
    findings.push(...checkWorkflowText(text, pkg));
  }
  return findings;
}

// --------------------------------------------------------------- self-test

function selfTest() {
  const dir = path.join(ROOT, 'test', 'fixtures', 'workflows');
  const out = [];
  let failed = 0;
  const say = (ok, name, why) => {
    if (!ok) failed++;
    out.push(`${ok ? 'ok  ' : 'FAIL'} ${name}${why ? `: ${why}` : ''}`);
  };
  let files = [];
  try {
    files = fs.readdirSync(dir).filter((f) => f.endsWith('.yml')).sort();
  } catch {
    say(false, 'fixtures folder', 'test/fixtures/workflows could not be read');
  }
  const covered = new Set();
  for (const f of files) {
    const text = fs.readFileSync(path.join(dir, f), 'utf8');
    const exp = /^# expect: ([a-z-]+)\s*$/m.exec(text);
    const sc = /^# scripts: ([a-z:, -]+)\s*$/m.exec(text);
    if (!exp) {
      say(false, f, 'no "# expect:" line');
      continue;
    }
    const scripts = { test: 'x', check: 'x' };
    if (sc) for (const s of sc[1].split(',')) scripts[s.trim()] = 'x';
    const found = checkWorkflowText(text, { scripts });
    const rules = [...new Set(found.map((x) => x.rule))];
    const want = exp[1] === 'none' ? [] : [exp[1]];
    if (exp[1] !== 'none' && !RULES.includes(exp[1])) say(false, f, `unknown rule ${exp[1]}`);
    else if (sameSet(rules, want)) {
      say(true, f, want.length ? `${want[0]} (${found[0].msg})` : 'passes');
      if (want.length) covered.add(want[0]);
    } else say(false, f, `expected ${want.join() || 'no finding'}, got ${rules.join() || 'no finding'}`);
  }
  for (const r of RULES) if (!covered.has(r)) say(false, `rule ${r}`, 'no planted file proves it');

  // The folder rule: a second workflow file fails.
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'chess-wfcheck-'));
  const made = [];
  try {
    const good = path.join(ROOT, '.github', 'workflows', 'deploy.yml');
    fs.copyFileSync(good, path.join(tmp, 'deploy.yml'));
    made.push(path.join(tmp, 'deploy.yml'));
    const pkg = { scripts: { test: 'x', check: 'x' } };
    say(checkWorkflowDir(tmp, pkg).length === 0, 'workflow folder with only deploy.yml', 'the real workflow passes');
    fs.writeFileSync(path.join(tmp, 'extra.yml'), 'name: x\n');
    made.push(path.join(tmp, 'extra.yml'));
    say(checkWorkflowDir(tmp, pkg).some((x) => /another file/.test(x.msg)), 'workflow folder with a second file', 'fails');
  } finally {
    for (const f of made) {
      try {
        fs.rmSync(f);
      } catch {
        /* a leftover temp file is harmless */
      }
    }
    try {
      fs.rmdirSync(tmp);
    } catch {
      /* the folder is in the temp area and empty or already gone */
    }
  }
  for (const l of out) console.log(l);
  console.log(failed ? `check-workflow self-test: ${failed} failed` : `check-workflow self-test: all ${out.length} checks passed (${files.length} planted files)`);
  return failed === 0;
}

function main() {
  if (process.argv.includes('--self-test')) {
    process.exit(selfTest() ? 0 : 1);
  }
  let pkg;
  try {
    pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  } catch {
    console.error('check-workflow: package.json could not be read');
    process.exit(1);
  }
  const found = checkWorkflowDir(path.join(ROOT, '.github', 'workflows'), pkg);
  if (found.length) {
    console.error('Workflow problems:\n- ' + found.map((f) => `${f.rule}: ${f.msg}`).join('\n- '));
    process.exit(1);
  }
  console.log('OK: the workflow holds every release rule.');
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) main();
