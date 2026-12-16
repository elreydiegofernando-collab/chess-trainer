// Workflow check: reads .github/workflows/deploy.yml and fails unless the
// security shape of the release pipeline holds. Run by `npm run check`.
//
//   node scripts/check-workflow.mjs               check the real workflow
//   node scripts/check-workflow.mjs --self-test   build each planted bad file from
//                                                 the real workflow (see
//                                                 workflow-fixtures.mjs) and prove it
//                                                 fails for exactly its own rules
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
import { spawnSync } from 'node:child_process';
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
  'ascii-only',
  'yaml-subset',
  'unknown-key',
  'runs-on',
  'permissions-top',
  'job-set',
  'contents-read',
  'write-only-deploy',
  'deploy-permissions',
  'uses-pinned',
  'uses-comment',
  'action-allowlist',
  'pin-list',
  'checkout-persist-credentials',
  'npm-ci-ignore-scripts',
  'whole-line-command',
  'no-risky-trigger',
  'no-secrets',
  'expression-allowlist',
  'trigger-set',
  'branch-trigger',
  'dispatch-inputs',
  'deploy-needs',
  'build-needs',
  'environment-url',
  'node-version',
  'deploy-if',
  'deploy-environment',
  'deploy-steps',
  'concurrency',
  'artifact-main-only',
  'upload-path',
  'timeout-minutes',
  'setup-node-no-cache',
  'test-job-steps',
  'build-job-steps',
  'scripts-called-by-name',
  'test-script-chain',
  'check-script',
  'openings-script',
  'script-hooks',
  'lockfile-resolved',
  'lockfile-integrity',
  'npm-config-files',
  'chessjs-package-missing',
];

// The only actions that may run, each at one exact commit and release tag.
// Equal to review/T06/ACTION-PINS.md in the project folder (read from each
// actions/* repository itself). Changing a pin is a deliberate edit here.
export const PINS = {
  'actions/checkout': { sha: '3d3c42e5aac5ba805825da76410c181273ba90b1', tag: 'v7.0.1' },
  'actions/setup-node': { sha: '8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce', tag: 'v7.2.0' },
  'actions/upload-pages-artifact': { sha: 'fc324d3547104276b827a68afc52ff2a11cc49c9', tag: 'v5.0.0' },
  'actions/deploy-pages': { sha: '368f82528645a54fb793d4d04e342629a3f51346', tag: 'v5.0.1' },
};
const PIN = /^actions\/([A-Za-z0-9._-]+)@([0-9a-f]{40})$/;
const MAIN_IF = "github.ref == 'refs/heads/main'";
const JOBS = ['test', 'build', 'deploy'];
const TOP_KEYS = ['name', 'on', 'permissions', 'jobs'];
const JOB_KEYS = ['runs-on', 'timeout-minutes', 'permissions', 'steps'];
const DEPLOY_ONLY_KEYS = ['needs', 'if', 'environment', 'concurrency'];
const STEP_KEYS = ['name', 'id', 'uses', 'with', 'run'];
const WITH_KEYS = {
  'actions/checkout': ['persist-credentials'],
  'actions/setup-node': ['node-version', 'package-manager-cache'],
  'actions/upload-pages-artifact': ['path'],
  'actions/deploy-pages': [],
};
// The build job's stamp step, word for word.
const STAMP_RUN =
  `sed -i "s/^const VERSION = 'dev';$/const VERSION = '\${GITHUB_SHA::12}';/" site/sw.js\n` +
  `grep -q "^const VERSION = '\${GITHUB_SHA::12}';$" site/sw.js\n`;
const SCRIPT_NAME = /^(content|openings)(:.*)?$/;
const URL_EXACT = '${{ steps.deployment.outputs.page_url }}';
const NODE_VERSION = '24';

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

const countOf = (s, needle) => (typeof s === 'string' ? s.split(needle).length - 1 : 0);

// Returns an array of { rule, msg }. `pkg` is the parsed package.json.
export function checkWorkflowText(text, pkg) {
  const findings = [];
  const add = (rule, msg) => findings.push({ rule, msg });

  // Printable ASCII, line feeds and tabs only (a tab is then refused by the
  // reader). Other line breaks (U+0085, U+2028, U+2029) and hidden marks must
  // never reach a YAML reader that might treat them differently from this one.
  if (typeof text !== 'string' || /[^\x20-\x7e\t\n]/.test(text.replace(/\r\n/g, '\n'))) {
    add('ascii-only', 'the file holds a character outside printable ASCII (or a lone carriage return)');
    return findings;
  }

  let doc;
  try {
    doc = parseYaml(text);
  } catch (e) {
    add('yaml-subset', e instanceof YamlSubsetError ? e.message : 'the file could not be read');
    return findings;
  }

  // Raw text rules: comments and text blocks count too.
  if (/\b(pull_request_target|workflow_run)\b/.test(text)) add('no-risky-trigger', 'pull_request_target or workflow_run appears');
  if (/\bsecrets\b/i.test(text) || /github\.token/i.test(text)) add('no-secrets', 'secrets or github.token appears (no secret is used)');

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

  // Top level: exact keys, and permissions are exactly {}.
  for (const k of Object.keys(doc)) if (!TOP_KEYS.includes(k)) add('unknown-key', `the top level has the key ${k}`);
  if (!(isObj(doc.permissions) && Object.keys(doc.permissions).length === 0)) add('permissions-top', 'the top-level permissions must be exactly {}');

  // Jobs.
  const jobs = isObj(doc.jobs) ? doc.jobs : null;
  if (!jobs || !sameSet(Object.keys(jobs), JOBS)) add('job-set', 'the jobs must be exactly test, build and deploy');
  const jobList = jobs ? Object.entries(jobs).filter(([, j]) => isObj(j)) : [];
  if (jobs && jobList.length !== Object.keys(jobs).length) add('job-set', 'a job is not a mapping');

  const allSteps = [];
  for (const [name, job] of jobList) {
    const allowed = name === 'deploy' ? [...JOB_KEYS, ...DEPLOY_ONLY_KEYS] : name === 'build' ? [...JOB_KEYS, 'needs'] : JOB_KEYS;
    for (const k of Object.keys(job)) if (!allowed.includes(k)) add('unknown-key', `job ${name} has the key ${k}`);
    if (job['runs-on'] !== 'ubuntu-latest') add('runs-on', `job ${name} must run on ubuntu-latest`);
    if ('uses' in job) add('uses-pinned', `job ${name} calls a reusable workflow`);

    const steps = Array.isArray(job.steps) ? job.steps.filter(isObj) : [];
    if (!Array.isArray(job.steps) || steps.length !== job.steps.length) add('job-set', `job ${name} has no readable steps`);
    for (const s of steps) allSteps.push({ job: name, step: s });

    const t = job['timeout-minutes'];
    if (!(typeof t === 'string' && /^[1-9]\d?$/.test(t) && Number(t) <= 60)) add('timeout-minutes', `job ${name} needs timeout-minutes (1 to 60)`);

    const perms = job.permissions;
    if (name !== 'deploy') {
      if (!isObj(perms)) add('write-only-deploy', `job ${name} must set permissions as a mapping`);
      else if (Object.values(perms).some((v) => v !== 'read' && v !== 'none')) add('write-only-deploy', `job ${name} holds a write permission`);
      // Exactly { contents: read }: no other key, not even another read.
      if (['test', 'build'].includes(name) && !(isObj(perms) && Object.keys(perms).length === 1 && perms.contents === 'read')) add('contents-read', `job ${name} needs permissions of exactly contents: read`);
    } else {
      const ok = isObj(perms) && sameSet(Object.keys(perms), ['pages', 'id-token']) && perms.pages === 'write' && perms['id-token'] === 'write';
      if (!ok) add('deploy-permissions', 'deploy must hold exactly pages: write and id-token: write');
      const c = job.concurrency;
      const cok = isObj(c) && sameSet(Object.keys(c), ['group', 'cancel-in-progress']) && c.group === 'pages' && c['cancel-in-progress'] === 'false';
      if (!cok) add('concurrency', 'deploy needs concurrency group pages with cancel-in-progress: false');
      if (isObj(job.environment)) {
        for (const k of Object.keys(job.environment)) if (k !== 'name' && k !== 'url') add('unknown-key', `deploy environment has the key ${k}`);
      }
    }
  }

  // Every `uses` anywhere is pinned to an exact listed commit, with its tag in the comment.
  walk(doc, (node, key) => {
    if (key !== 'uses') return;
    const m = typeof node === 'string' ? PIN.exec(node) : null;
    if (!m) return add('uses-pinned', 'a uses value is not actions/<name>@<40 hex>');
    const pin = PINS[`actions/${m[1]}`];
    if (!pin) add('action-allowlist', `action ${m[1]} is not on the list`);
    else if (pin.sha !== m[2]) add('pin-list', `action ${m[1]} is not at its listed commit`);
  });
  for (const l of text.split(/\r?\n/)) {
    const u = /^\s*(?:-\s+)?uses:\s*(\S+)(.*)$/.exec(l);
    if (!u) continue;
    const tag = /^\s+#\s*(v\d+\.\d+\.\d+)\s*$/.exec(u[2]);
    const action = u[1].split('@')[0];
    const pin = PINS[action];
    if (!tag) add('uses-comment', 'a uses line has no # vX.Y.Z version comment');
    else if (pin && tag[1] !== pin.tag) add('uses-comment', `the version comment for ${action} does not match its listed tag`);
  }

  // Step keys and inputs, and the other step-level rules.
  const uploadStep = (() => {
    const ups = allSteps.filter(({ step }) => typeof step.uses === 'string' && step.uses.startsWith('actions/upload-pages-artifact@'));
    return ups.length === 1 ? ups[0] : null;
  })();
  for (const { job, step } of allSteps) {
    const isUpload = uploadStep && uploadStep.step === step;
    const allowed = isUpload ? [...STEP_KEYS, 'if'] : STEP_KEYS;
    for (const k of Object.keys(step)) if (!allowed.includes(k)) add('unknown-key', `a step in ${job} has the key ${k}`);
    const uses = typeof step.uses === 'string' ? step.uses : '';
    const action = uses.split('@')[0];
    if (step.with !== undefined) {
      if (!isObj(step.with)) add('unknown-key', `a step in ${job} has a with that is not a mapping`);
      else if (WITH_KEYS[action]) {
        for (const k of Object.keys(step.with)) if (!WITH_KEYS[action].includes(k)) add('unknown-key', `a ${action} step has the input ${k}`);
      } else add('unknown-key', `a step in ${job} has a with but no listed uses`);
    }
    const withs = isObj(step.with) ? step.with : {};
    if (action === 'actions/checkout' && withs['persist-credentials'] !== 'false') {
      add('checkout-persist-credentials', `a checkout in ${job} needs persist-credentials: false`);
    }
    if (action === 'actions/setup-node' && withs['node-version'] !== NODE_VERSION) add('node-version', `setup-node in ${job} must use node-version: ${NODE_VERSION}`);
    if (action === 'actions/setup-node' && (withs['package-manager-cache'] !== 'false' || 'cache' in withs || 'cache-dependency-path' in withs)) {
      add('setup-node-no-cache', 'setup-node needs package-manager-cache: false and no cache input');
    }
    if (step.run !== undefined) {
      if (typeof step.run !== 'string') add('whole-line-command', `a run value in ${job} is not text`);
      for (const c of commandsOf(typeof step.run === 'string' ? step.run : '')) {
        if (/(?:^|\s)npm\s+(?:ci|clean-install|install-clean)(?:\s|$)/.test(c)) {
          if (!/(?:^|\s)--ignore-scripts(?:\s|$)/.test(c)) add('npm-ci-ignore-scripts', 'an npm ci has no --ignore-scripts');
        } else if (/(?:^|\s)npm\s+(?:install|i|add|update|up|upgrade)(?:\s|$)/.test(c)) {
          add('npm-ci-ignore-scripts', 'npm install is not allowed; use npm ci --ignore-scripts');
        }
      }
    }
  }

  // ${{ }} only in the two if: keys, environment.url and the upload path.
  const deploy = jobs && isObj(jobs.deploy) ? jobs.deploy : null;
  const exprValues = [deploy && deploy.if, uploadStep && uploadStep.step.if, deploy && isObj(deploy.environment) && deploy.environment.url, uploadStep && isObj(uploadStep.step.with) && uploadStep.step.with.path];
  const allowedExpr = exprValues.reduce((n, v) => n + countOf(v, '${{'), 0);
  if (countOf(text, '${{') !== allowedExpr) add('expression-allowlist', '${{ }} appears outside the two if: keys, environment.url and the upload path');

  // The test job: the same three first steps, then only whole-line commands.
  const test = jobs && isObj(jobs.test) && Array.isArray(jobs.test.steps) ? jobs.test.steps.filter(isObj) : [];
  const kind = (s) => (typeof s.uses === 'string' ? `uses:${s.uses.split('@')[0]}` : typeof s.run === 'string' ? `run:${s.run}` : 'other');
  const tk = test.map(kind);
  const scripts = pkg && isObj(pkg.scripts) ? Object.keys(pkg.scripts).filter((s) => SCRIPT_NAME.test(s)) : [];
  const allowedCmds = ['npm ci --ignore-scripts', 'npm test', 'npm run check', ...scripts.map((s) => `npm run ${s}`)];
  if (!(tk[0] === 'uses:actions/checkout' && tk[1] === 'uses:actions/setup-node' && typeof tk[2] === 'string' && /^run:npm ci(\s|$)/.test(tk[2]))) {
    add('test-job-steps', 'the test job must start with checkout, setup-node and npm ci');
  }
  const rest = tk.slice(3);
  for (const need of ['npm test', 'npm run check']) {
    if (rest.filter((k) => k === `run:${need}`).length !== 1) add('test-job-steps', `the test job must run ${need} exactly once`);
  }
  if (rest.some((k) => !k.startsWith('run:'))) add('test-job-steps', 'the test job holds a step that is not a run step after npm ci');
  for (const s of test) {
    if (typeof s.run !== 'string') continue;
    const whole = s.run.replace(/\n$/, '');
    if (/[|&;`\n]|\$\(/.test(whole) || !allowedCmds.includes(whole)) add('whole-line-command', 'a test job run is not exactly one allowed whole-line command');
  }
  for (const s of scripts) {
    if (!test.some((x) => x.run === `npm run ${s}`)) add('scripts-called-by-name', `the test job does not call npm run ${s}`);
  }

  // The build job: exactly checkout, the stamp, the upload.
  const build = jobs && isObj(jobs.build) && Array.isArray(jobs.build.steps) ? jobs.build.steps.filter(isObj) : [];
  if (!sameList(build.map(kind), ['uses:actions/checkout', `run:${STAMP_RUN}`, 'uses:actions/upload-pages-artifact'])) {
    add('build-job-steps', 'the build job must hold exactly checkout, the VERSION stamp and the Pages upload');
  }

  // The build job runs only after the test job, so no test machine is alive
  // while the Pages artifact exists.
  const buildJob = jobs && isObj(jobs.build) ? jobs.build : null;
  if (buildJob && !(Array.isArray(buildJob.needs) && buildJob.needs.length === 1 && buildJob.needs[0] === 'test')) add('build-needs', 'build needs: [test]');

  // The deploy job: after both others, on main only, one step, the environment.
  if (deploy) {
    const needs = deploy.needs;
    if (!(Array.isArray(needs) && sameSet(needs, ['test', 'build']))) add('deploy-needs', 'deploy needs: [test, build]');
    if (normIf(deploy.if) !== MAIN_IF) add('deploy-if', "deploy must run only when github.ref == 'refs/heads/main'");
    const env = deploy.environment;
    if (!(isObj(env) && env.url === URL_EXACT)) add('environment-url', `deploy environment.url must be exactly ${URL_EXACT}`);
    const envName = typeof env === 'string' ? env : isObj(env) ? env.name : null;
    if (envName !== 'github-pages') add('deploy-environment', 'deploy must use the github-pages environment');
    const steps = Array.isArray(deploy.steps) ? deploy.steps : [];
    const only = steps.length === 1 && isObj(steps[0]) && typeof steps[0].uses === 'string' && steps[0].uses.startsWith('actions/deploy-pages@') && !('run' in steps[0]);
    if (!only) add('deploy-steps', 'deploy must hold one step, actions/deploy-pages');
  }

  // The Pages artifact is uploaded only on main, only by build, only from site/.
  const uploadOk = uploadStep && uploadStep.job === 'build' && normIf(uploadStep.step.if) === MAIN_IF;
  if (!uploadOk) add('artifact-main-only', "the build job must upload the Pages artifact once, only when github.ref == 'refs/heads/main'");
  if (!(uploadStep && isObj(uploadStep.step.with) && uploadStep.step.with.path === 'site')) add('upload-path', 'the Pages upload must use path: site');

  // One finding per rule and message.
  const seen = new Set();
  return findings.filter((f) => {
    const k = `${f.rule}\t${f.msg}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

function sameList(a, b) {
  return a.length === b.length && a.every((x, i) => x === b[i]);
}

// ------------------------------------------------- package, lockfile, npm config

// The exact `npm test` chain: these commands, in this order, joined by " && "
// and nothing else. Removing, reordering or replacing one fails the check.
// ADDING A TEST FILE MEANS ADDING IT TO THIS LIST IN THE SAME COMMIT.
export const TEST_CHAIN = [
  'node scripts/test-why.mjs',
  'node scripts/test-engine.mjs',
  'node scripts/test-bots.mjs',
  'node scripts/test-bots-t04.mjs',
  'node scripts/test-calibrate.mjs',
  'node scripts/test-storage.mjs',
  'node scripts/test-seed.mjs',
  'node scripts/test-rating.mjs',
  'node scripts/test-srs.mjs',
  'node scripts/test-boot.mjs',
  'node scripts/test-game.mjs',
  'node scripts/test-sw.mjs',
  'node scripts/test-openings.mjs',
  'node scripts/check-workflow.mjs --self-test',
  'node scripts/leak-check.mjs --self-test',
];
export const CHECK_SCRIPT = 'node scripts/check.mjs';

// The `openings` script (T11) is required outright below: package.json must hold it exactly,
// and the `scripts-called-by-name` rule in checkWorkflowText then makes the real workflow call
// it. TODO(T13): the `content` script does not exist yet; when it lands, add its rule HERE the
// same way. Until then, deleting a `content` script removes its requirement, so the lead
// reviews that change.
export const OPENINGS_SCRIPT = 'node scripts/test-openings.mjs';
export function checkPackage(pkg) {
  const findings = [];
  const add = (rule, msg) => findings.push({ rule, msg });
  const scripts = pkg && isObj(pkg.scripts) ? pkg.scripts : null;
  if (!scripts) {
    add('test-script-chain', 'package.json has no scripts');
    return findings;
  }
  if (scripts.test !== TEST_CHAIN.join(' && ')) {
    add('test-script-chain', 'scripts.test must be exactly the listed test files joined by && (scripts/check-workflow.mjs, TEST_CHAIN)');
  }
  if (scripts.openings !== OPENINGS_SCRIPT) add('openings-script', `scripts.openings must be exactly: ${OPENINGS_SCRIPT}`);
  if (scripts.check !== CHECK_SCRIPT) add('check-script', `scripts.check must be exactly: ${CHECK_SCRIPT}`);
  for (const k of Object.keys(scripts)) {
    if (/^(pre|post)(test|check|content|openings)(:.*)?$/.test(k)) add('script-hooks', `the script ${k} would run around a script the workflow calls`);
  }
  return findings;
}

const REGISTRY = 'https://registry.npmjs.org/';
const SHA512 = /^sha512-[A-Za-z0-9+/]{86}==$/;

// Every package comes from the public npm registry with a sha512 integrity.
// Names are printed, never the resolved address.
export function checkLockfile(lock) {
  const findings = [];
  const add = (rule, msg) => findings.push({ rule, msg });
  if (!isObj(lock) || lock.lockfileVersion !== 3 || !isObj(lock.packages)) {
    add('lockfile-resolved', 'package-lock.json is not a lockfileVersion 3 file with a packages list');
    return findings;
  }
  for (const [name, p] of Object.entries(lock.packages)) {
    if (name === '') continue;
    if (!isObj(p)) {
      add('lockfile-resolved', `the entry ${name} is not a mapping`);
      continue;
    }
    if (typeof p.resolved !== 'string' || !p.resolved.startsWith(REGISTRY)) add('lockfile-resolved', `${name} does not resolve to ${REGISTRY}`);
    if (typeof p.integrity !== 'string' || !SHA512.test(p.integrity)) add('lockfile-integrity', `${name} has no sha512 integrity`);
  }
  return findings;
}

// `paths` are tracked file paths (git ls-files). No npm config, no submodules.
export function checkNpmConfig(paths) {
  const findings = [];
  for (const p of paths) {
    const base = p.split('/').pop();
    if (base === '.npmrc' || base === '.gitmodules') findings.push({ rule: 'npm-config-files', msg: `${p} is tracked` });
  }
  return findings;
}

// 'compare' when the installed chess.js files are there; otherwise 'fail' in CI
// (npm ci has run, so a missing file is a real problem) and 'note' on a PC.
export function chessJsFilesStatus(ci, present) {
  return present ? 'compare' : ci ? 'fail' : 'note';
}

function trackedFiles(root) {
  const r = spawnSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, windowsHide: true });
  return r.status === 0 ? r.stdout.split('\0').filter(Boolean) : null;
}

// Reads the real package.json (given), package-lock.json and the tracked file
// list, and returns the findings from the checks above.
export function checkSupplyChain(root, pkg) {
  const findings = checkPackage(pkg);
  try {
    findings.push(...checkLockfile(JSON.parse(fs.readFileSync(path.join(root, 'package-lock.json'), 'utf8'))));
  } catch {
    findings.push({ rule: 'lockfile-resolved', msg: 'package-lock.json could not be read' });
  }
  for (const n of ['.npmrc', '.gitmodules']) {
    if (fs.existsSync(path.join(root, n))) findings.push({ rule: 'npm-config-files', msg: `${n} exists in the project folder` });
  }
  const tracked = trackedFiles(root);
  if (tracked) findings.push(...checkNpmConfig(tracked));
  else if (process.env.CI) findings.push({ rule: 'npm-config-files', msg: 'the tracked file list could not be read' });
  return findings;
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

// Every planted bad file is built here from the real deploy.yml by one text
// substitution (scripts/workflow-fixtures.mjs), so the cases follow the real
// file. Each must fail for exactly the rules it lists, and every rule must be
// proven by at least one case.
const normalizeLf = (s) => s.replace(/\r\n/g, '\n');

// Runs every planted workflow case against `realText`. Returns one result per
// case, and the set of rules the passing cases proved. A checkout with CRLF
// line endings (autocrlf) is turned to LF first, so substitutions still match.
function runWorkflowCases(CASES, realText, baseScripts) {
  const results = [];
  const covered = new Set();
  const names = new Set();
  const real = normalizeLf(realText);
  for (const c of CASES) {
    if (names.has(c.name)) results.push({ ok: false, name: c.name, why: 'two cases have this name' });
    names.add(c.name);
    let text;
    try {
      text = c.make(real);
    } catch (e) {
      results.push({ ok: false, name: c.name, why: `the substitution does not match the real workflow (${e.message})` });
      continue;
    }
    const scripts = { ...baseScripts };
    for (const s of c.scripts || []) scripts[s] = 'x';
    const found = checkWorkflowText(text, { scripts });
    const rules = [...new Set(found.map((x) => x.rule))];
    const bad = c.expect.filter((r) => !RULES.includes(r));
    if (bad.length) results.push({ ok: false, name: c.name, why: `unknown rule ${bad.join()}` });
    else if (sameSet(rules, c.expect)) {
      results.push({ ok: true, name: c.name, why: c.expect.length ? c.expect.join(' + ') : 'passes' });
      for (const r of c.expect) covered.add(r);
    } else results.push({ ok: false, name: c.name, why: `expected ${c.expect.join() || 'no finding'}, got ${rules.join() || 'no finding'}` });
  }
  return { results, covered };
}

// Runs a list of { name, expect, run() -> findings } cases the same way.
function runFindingCases(cases, covered, say, seenNames) {
  for (const c of cases) {
    if (seenNames.has(c.name)) say(false, c.name, 'two cases have this name');
    seenNames.add(c.name);
    let rules;
    try {
      rules = [...new Set(c.run().map((x) => x.rule))];
    } catch (e) {
      say(false, c.name, `the case could not be built (${e.message})`);
      continue;
    }
    const bad = c.expect.filter((r) => !RULES.includes(r));
    if (bad.length) say(false, c.name, `unknown rule ${bad.join()}`);
    else if (sameSet(rules, c.expect)) {
      say(true, c.name, c.expect.length ? c.expect.join(' + ') : 'passes');
      for (const r of c.expect) covered.add(r);
    } else say(false, c.name, `expected ${c.expect.join() || 'no finding'}, got ${rules.join() || 'no finding'}`);
  }
}

// Every planted bad file is built here from the real deploy.yml by one text
// substitution (scripts/workflow-fixtures.mjs), so the cases follow the real
// file. Each must fail for exactly the rules it lists, and every rule must be
// proven by at least one case. The package, lockfile and npm config cases are
// built from the real package.json and package-lock.json the same way.
async function selfTest() {
  const { CASES, PACKAGE_CASES, LOCK_CASES, CONFIG_CASES, CHESSJS_CASES } = await import('./workflow-fixtures.mjs');
  const out = [];
  let failed = 0;
  const say = (ok, name, why) => {
    if (!ok) failed++;
    out.push(`${ok ? 'ok  ' : 'FAIL'} ${name}${why ? `: ${why}` : ''}`);
  };
  const readReal = (rel, parse) => {
    try {
      const raw = fs.readFileSync(path.join(ROOT, ...rel.split('/')), 'utf8');
      return parse ? JSON.parse(raw) : raw;
    } catch {
      say(false, `real ${rel}`, 'could not be read');
      return parse ? null : '';
    }
  };
  const real = readReal('.github/workflows/deploy.yml', false);
  const realPkg = readReal('package.json', true);
  const realLock = readReal('package-lock.json', true);

  // The baseline scripts come from the real package.json, so adding the content
  // or openings script later does not break every case.
  const baseScripts = { test: 'x', check: 'x' };
  for (const s of Object.keys(realPkg && isObj(realPkg.scripts) ? realPkg.scripts : {})) if (SCRIPT_NAME.test(s)) baseScripts[s] = 'x';

  const first = runWorkflowCases(CASES, real, baseScripts);
  for (const r of first.results) say(r.ok, r.name, r.why);
  const covered = new Set(first.covered);
  // A CRLF checkout of the real workflow gives the same results as an LF one.
  const crlf = runWorkflowCases(CASES, real.replace(/\r?\n/g, '\r\n'), baseScripts);
  const same = crlf.results.length === first.results.length && crlf.results.every((r, i) => r.ok === first.results[i].ok && r.name === first.results[i].name);
  say(same, 'every workflow case gives the same result on a CRLF checkout', same ? 'same' : 'a case differs');

  const seen = new Set(CASES.map((c) => c.name));
  const clone = (v) => structuredClone(v);
  runFindingCases(PACKAGE_CASES.map((c) => ({ name: c.name, expect: c.expect, run: () => checkPackage(c.make(clone(realPkg))) })), covered, say, seen);
  runFindingCases(LOCK_CASES.map((c) => ({ name: c.name, expect: c.expect, run: () => checkLockfile(c.make(clone(realLock))) })), covered, say, seen);
  runFindingCases(CONFIG_CASES.map((c) => ({ name: c.name, expect: c.expect, run: () => checkNpmConfig(c.paths) })), covered, say, seen);
  for (const c of CHESSJS_CASES) {
    const got = chessJsFilesStatus(c.ci, c.present);
    say(got === c.want, c.name, got === c.want ? got : `expected ${c.want}, got ${got}`);
    if (got === c.want && c.want === 'fail') covered.add('chessjs-package-missing');
  }
  for (const r of RULES) if (!covered.has(r)) say(false, `rule ${r}`, 'no planted case proves it');

  // The folder rule: a second workflow file fails.
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'chess-wfcheck-'));
  const made = [];
  try {
    const good = path.join(ROOT, '.github', 'workflows', 'deploy.yml');
    fs.copyFileSync(good, path.join(tmp, 'deploy.yml'));
    made.push(path.join(tmp, 'deploy.yml'));
    const pkg = { scripts: baseScripts };
    say(checkWorkflowDir(tmp, pkg).length === 0, 'workflow folder with only deploy.yml', 'the real workflow passes');
    fs.writeFileSync(path.join(tmp, 'extra.yml'), 'name: x\n');
    made.push(path.join(tmp, 'extra.yml'));
    say(checkWorkflowDir(tmp, pkg).some((x) => /another file/.test(x.msg)), 'workflow folder with a second file', 'fails');
  } finally {
    for (const f of made) {
      try {
        fs.rmSync(f); // one file this self-test made, never a folder
      } catch {
        /* a leftover temp file is harmless */
      }
    }
    try {
      fs.rmdirSync(tmp); // not recursive: only succeeds when the folder is empty
    } catch {
      /* the folder is in the temp area and empty or already gone */
    }
  }
  for (const l of out) console.log(l);
  console.log(failed ? `check-workflow self-test: ${failed} failed` : `check-workflow self-test: all ${out.length} checks passed (${CASES.length} workflow cases, ${PACKAGE_CASES.length + LOCK_CASES.length + CONFIG_CASES.length + CHESSJS_CASES.length} package, lockfile and config cases)`);
  return failed === 0;
}

function main() {
  if (process.argv.includes('--self-test')) {
    selfTest().then((ok) => process.exit(ok ? 0 : 1), () => process.exit(1));
    return;
  }
  let pkg;
  try {
    pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  } catch {
    console.error('check-workflow: package.json could not be read');
    process.exit(1);
  }
  const found = [...checkWorkflowDir(path.join(ROOT, '.github', 'workflows'), pkg), ...checkSupplyChain(ROOT, pkg)];
  if (found.length) {
    console.error('Workflow problems:\n- ' + found.map((f) => `${f.rule}: ${f.msg}`).join('\n- '));
    process.exit(1);
  }
  console.log('OK: the workflow, the test script chain and the lockfile hold every release rule.');
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) main();
