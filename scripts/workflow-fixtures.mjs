// Planted bad workflows for scripts/check-workflow.mjs --self-test.
//
// Each case is built from the REAL .github/workflows/deploy.yml by one text
// substitution, so the cases follow the real file. If the real file changes so
// that a substitution no longer matches exactly once, the self-test fails and
// says which case to update. `expect` lists exactly the rules the case must
// trip (a case that fails for any other reason is a failure too). `scripts`
// names fake package.json content/openings scripts for that case.

// Replaces `from` with `to`; throws unless `from` appears exactly once.
function once(text, from, to) {
  const n = text.split(from).length - 1;
  if (n !== 1) throw new Error(`expected one match, found ${n}`);
  return text.replace(from, () => to);
}

// Applies fn to one job's text (from "  name:" to the next job or the end).
function inJob(text, job, fn) {
  const start = text.indexOf(`\n  ${job}:\n`) + 1;
  if (start === 0) throw new Error(`no job ${job}`);
  const rest = text.slice(start + 1);
  const m = /\n  [a-z]+:\n/.exec(rest);
  const end = m ? start + 1 + m.index + 1 : text.length;
  return text.slice(0, start) + fn(text.slice(start, end)) + text.slice(end);
}

const CHECKOUT_SHA = '3d3c42e5aac5ba805825da76410c181273ba90b1';
const FAKE_SHA = 'a'.repeat(40);
const AFTER_TESTS = '        run: npm test\n';
const extraTestStep = (cmd) => (t) => once(t, AFTER_TESTS, `${AFTER_TESTS}\n      - name: Extra\n        run: ${cmd}\n`);
const extraBuildStep = (body) => (t) => inJob(t, 'build', (j) => once(j, '      # Each deploy', `      - name: Extra\n${body}\n      # Each deploy`));
const inTest = (fn) => (t) => inJob(t, 'test', fn);
const inBuild = (fn) => (t) => inJob(t, 'build', fn);
const inDeploy = (fn) => (t) => inJob(t, 'deploy', fn);
const swap = (from, to) => (t) => once(t, from, to);
const c = (name, expect, make, scripts) => ({ name, expect, make, scripts });

export const CASES = [
  c('the real workflow passes', [], (t) => t),
  c('a CRLF copy of the real workflow passes', [], (t) => t.replace(/\r?\n/g, '\r\n')),
  c('the real workflow with a content and an openings step passes', [], swap(AFTER_TESTS, `${AFTER_TESTS}\n      - name: Content\n        run: npm run content\n\n      - name: Openings\n        run: npm run openings\n`), ['content', 'openings']),

  // Printable ASCII only.
  c('ascii: a U+2028 line separator', ['ascii-only'], swap('name: Deploy to GitHub Pages\n\n#', 'name: Deploy to GitHub Pages name: other\n\n#')),
  c('ascii: a U+2029 paragraph separator', ['ascii-only'], swap('name: Deploy to GitHub Pages\n\n#', 'name: Deploy to GitHub Pages \n\n#')),
  c('ascii: a U+0085 next-line mark', ['ascii-only'], swap('name: Deploy to GitHub Pages\n\n#', 'name: Deploy to GitHub Pages\u0085\n\n#')),
  c('ascii: a byte order mark', ['ascii-only'], (t) => '﻿' + t),
  c('ascii: a control character', ['ascii-only'], swap('permissions: {}\n', 'permissions: {}\x01\n')),
  c('ascii: a lone carriage return', ['ascii-only'], swap('permissions: {}\n', 'permissions: {}\rx\n')),

  // Keys the reader does not know are refused at every level.
  c('keys: continue-on-error on the test step', ['unknown-key'], swap(AFTER_TESTS, `${AFTER_TESTS}        continue-on-error: true\n`)),
  c('keys: a step if: false on npm test', ['unknown-key'], swap(AFTER_TESTS, `        if: false\n${AFTER_TESTS}`)),
  c('keys: a step shell on npm test', ['unknown-key'], swap(AFTER_TESTS, `${AFTER_TESTS}        shell: true {0}\n`)),
  c('keys: top-level defaults', ['unknown-key'], swap('permissions: {}\n', 'permissions: {}\n\ndefaults:\n  run:\n    shell: true {0}\n')),
  c('keys: top-level env', ['unknown-key'], swap('permissions: {}\n', 'permissions: {}\n\nenv:\n  A: b\n')),
  c('keys: env on a job', ['unknown-key'], inTest((j) => once(j, '    timeout-minutes: 20\n', '    timeout-minutes: 20\n    env:\n      A: b\n'))),
  c('keys: env on a step', ['unknown-key'], swap(AFTER_TESTS, `${AFTER_TESTS}        env:\n          A: b\n`)),
  c('keys: container on deploy', ['unknown-key'], inDeploy((j) => once(j, '    environment:\n', '    container: node:24\n    environment:\n'))),
  c('keys: services on test', ['unknown-key'], inTest((j) => once(j, '    timeout-minutes: 20\n', '    timeout-minutes: 20\n    services:\n      db:\n        image: example\n'))),
  c('keys: needs on the test job', ['unknown-key'], inTest((j) => once(j, '    timeout-minutes: 20\n', '    timeout-minutes: 20\n    needs: [build]\n'))),
  c('keys: concurrency at the top level', ['unknown-key'], swap('permissions: {}\n', 'permissions: {}\n\nconcurrency:\n  group: pages\n  cancel-in-progress: false\n')),
  c('keys: concurrency on the build job', ['unknown-key'], inBuild((j) => once(j, '    timeout-minutes: 20\n', '    timeout-minutes: 20\n    concurrency:\n      group: other\n'))),
  c('keys: an extra environment key', ['unknown-key'], swap('      name: github-pages\n', '      name: github-pages\n      branch: x\n')),
  c('keys: an extra input on checkout', ['unknown-key'], inTest((j) => once(j, '          persist-credentials: false\n', '          persist-credentials: false\n          token: x\n'))),
  c('keys: runs-on self-hosted', ['runs-on'], inBuild((j) => once(j, 'runs-on: ubuntu-latest', 'runs-on: self-hosted'))),

  // Permissions and triggers.
  c('permissions: top level not empty', ['permissions-top'], swap('permissions: {}', 'permissions:\n  contents: read')),
  c('permissions: build holds id-token write', ['write-only-deploy'], inBuild((j) => once(j, '      contents: read\n', '      contents: read\n      id-token: write\n'))),
  c('permissions: test has no contents read', ['contents-read'], inTest((j) => once(j, '    permissions:\n      contents: read\n', '    permissions: {}\n'))),
  c('permissions: deploy lacks id-token', ['deploy-permissions'], inDeploy((j) => once(j, '      id-token: write\n', ''))),
  c('triggers: an extra pull_request', ['trigger-set'], swap('  workflow_dispatch:\n', '  workflow_dispatch:\n  pull_request:\n')),
  c('triggers: pull_request_target', ['no-risky-trigger'], swap('  workflow_dispatch:\n', '  workflow_dispatch:\n  pull_request_target:\n')),
  c('triggers: workflow_run', ['no-risky-trigger'], swap('  workflow_dispatch:\n', '  workflow_dispatch:\n  workflow_run:\n    workflows: [Other]\n')),
  c('triggers: a branch pattern', ['branch-trigger'], swap('branches: [main, v3-work]', "branches: [main, 'v3-*']")),
  c('triggers: every branch', ['branch-trigger'], swap('branches: [main, v3-work]', "branches: [main, '**']")),
  c('triggers: dispatch inputs', ['dispatch-inputs'], swap('  workflow_dispatch:\n', '  workflow_dispatch:\n    inputs:\n      skip:\n        description: Skip the tests\n        required: false\n')),

  // Pins.
  c('pins: a moving tag', ['uses-pinned'], inTest((j) => once(j, `actions/checkout@${CHECKOUT_SHA} # v7.0.1`, 'actions/checkout@v7 # v7.0.1'))),
  c('pins: one hex digit changed', ['pin-list'], inTest((j) => once(j, `actions/checkout@${CHECKOUT_SHA}`, `actions/checkout@${CHECKOUT_SHA.slice(0, -1)}0`))),
  c('pins: a wrong tag in the comment', ['uses-comment'], inTest((j) => once(j, `${CHECKOUT_SHA} # v7.0.1`, `${CHECKOUT_SHA} # v7.0.2`))),
  c('pins: no version comment', ['uses-comment'], inTest((j) => once(j, `${CHECKOUT_SHA} # v7.0.1`, CHECKOUT_SHA))),
  c('pins: an action that is not on the list', ['action-allowlist', 'build-job-steps'], extraBuildStep(`        uses: actions/configure-pages@${FAKE_SHA} # v6.0.0\n`)),
  c('pins: checkout keeps credentials', ['checkout-persist-credentials'], inBuild((j) => once(j, '        with:\n          persist-credentials: false\n', ''))),
  c('setup-node: package-manager-cache not set', ['setup-node-no-cache'], swap('          package-manager-cache: false\n', '')),
  c('setup-node: package-manager-cache true', ['setup-node-no-cache'], swap('package-manager-cache: false', 'package-manager-cache: true')),
  c('setup-node: a cache input', ['setup-node-no-cache', 'unknown-key'], swap('          node-version: 24\n', '          node-version: 24\n          cache: npm\n')),

  // Commands.
  c('commands: npm ci without --ignore-scripts', ['npm-ci-ignore-scripts', 'whole-line-command'], swap('run: npm ci --ignore-scripts', 'run: npm ci')),
  c('commands: an npm install step', ['npm-ci-ignore-scripts', 'whole-line-command'], extraTestStep('npm install example-package')),
  c('commands: npm test || true', ['whole-line-command', 'test-job-steps'], swap('run: npm test\n', 'run: npm test || true\n')),
  c('commands: npm test piped', ['whole-line-command', 'test-job-steps'], swap('run: npm test\n', 'run: npm test | cat\n')),
  c('commands: npm test then a second command', ['whole-line-command', 'test-job-steps'], swap('run: npm test\n', 'run: npm test; echo done\n')),
  c('commands: npm test in the background', ['whole-line-command', 'test-job-steps'], swap('run: npm test\n', 'run: npm test &\n')),
  c('commands: a command substitution', ['whole-line-command'], extraTestStep('echo $(date)')),
  c('commands: a backtick', ['whole-line-command'], extraTestStep('echo `date`')),
  c('commands: npm cit', ['whole-line-command'], extraTestStep('npm cit')),
  c('commands: npm install-test', ['whole-line-command'], extraTestStep('npm install-test')),
  c('commands: npm it', ['whole-line-command'], extraTestStep('npm it')),
  c('commands: npm rebuild', ['whole-line-command'], extraTestStep('npm rebuild')),
  c('commands: the test job without the setup-node step', ['test-job-steps'], inTest((j) => once(j, /      - name: Set up Node[\s\S]*?package-manager-cache: false\n\n/.exec(j)[0], ''))),
  c('commands: npm ci run before checkout', ['test-job-steps'], inTest((j) => once(j, '      - name: Checkout\n', '      - name: Early install\n        run: npm ci --ignore-scripts\n\n      - name: Checkout\n'))),
  c('commands: npm test twice', ['test-job-steps'], extraTestStep('npm test')),
  c('commands: the npm test step removed', ['test-job-steps'], swap('      - name: Run the tests\n        run: npm test\n\n', '')),
  c('commands: a content script the test job never calls', ['scripts-called-by-name'], (t) => t, ['content']),

  // Secrets and expressions.
  c('secrets: the word in a comment', ['no-secrets'], swap('permissions: {}\n', 'permissions: {}\n# uses secrets.EXAMPLE\n')),
  c('secrets: github.token in a comment', ['no-secrets'], swap('permissions: {}\n', 'permissions: {}\n# uses github.token\n')),
  c('secrets: an expression hidden in a text block comment', ['no-secrets', 'expression-allowlist', 'build-job-steps'], swap('          grep -q ', '          # ${{ secrets.X }}\n          grep -q ')),
  c('expressions: one in a build run step', ['expression-allowlist', 'build-job-steps'], extraBuildStep('        run: echo ${{ github.sha }}\n')),
  c('expressions: one in a test run step', ['expression-allowlist', 'whole-line-command'], extraTestStep('echo ${{ github.sha }}')),
  c('expressions: one in a comment', ['expression-allowlist'], swap('permissions: {}\n', 'permissions: {}\n# ${{ github.sha }}\n')),

  // Jobs and the shape of each job.
  c('jobs: an extra job', ['job-set'], (t) => t.replace(/\n*$/, '\n') + '\n  extra:\n    runs-on: ubuntu-latest\n    timeout-minutes: 20\n    permissions:\n      contents: read\n    steps:\n      - name: Noop\n        run: echo hi\n'),
  c('jobs: no timeout on build', ['timeout-minutes'], inBuild((j) => once(j, '    timeout-minutes: 20\n', ''))),
  c('jobs: deploy needs only test', ['deploy-needs'], swap('needs: [test, build]', 'needs: [test]')),
  c('jobs: deploy has no needs', ['deploy-needs'], swap('    needs: [test, build]\n', '')),
  c('jobs: deploy if widened', ['deploy-if'], inDeploy((j) => once(j, "if: github.ref == 'refs/heads/main'", "if: github.ref != 'refs/heads/dev'"))),
  c('jobs: deploy has no if', ['deploy-if'], inDeploy((j) => once(j, "    if: github.ref == 'refs/heads/main'\n", ''))),
  c('jobs: deploy in another environment', ['deploy-environment'], swap('name: github-pages', 'name: staging')),
  c('jobs: deploy holds a second step', ['deploy-steps'], inDeploy((j) => j.replace(/\n*$/, '\n') + '      - name: Extra\n        run: echo extra\n')),
  c('jobs: deploy cancels a run in progress', ['concurrency'], swap('cancel-in-progress: false', 'cancel-in-progress: true')),
  c('jobs: the upload runs on every branch', ['artifact-main-only'], inBuild((j) => once(j, "        if: github.ref == 'refs/heads/main'\n", ''))),
  c('jobs: the upload takes more than site', ['upload-path'], swap('          path: site\n', '          path: .\n')),
  c('jobs: the build stamp step removed', ['build-job-steps'], inBuild((j) => once(j, /      # Each deploy[\s\S]*?site\/sw\.js\n\n/.exec(j)[0], ''))),
  c('jobs: the build stamp changed', ['build-job-steps'], swap("          grep -q \"^const VERSION", "          true || grep -q \"^const VERSION")),

  // The reader refuses anything outside its subset.
  c('yaml: an anchor', ['yaml-subset'], swap('name: Deploy to GitHub Pages\n\n#', 'name: &title Deploy to GitHub Pages\n\n#')),
  c('yaml: an alias', ['yaml-subset'], swap('          node-version: 24\n', '          node-version: *ver\n')),
  c('yaml: a merge key', ['yaml-subset'], inTest((j) => once(j, '    timeout-minutes: 20\n', '    <<: *shared\n'))),
  c('yaml: a tag', ['yaml-subset'], swap('node-version: 24', 'node-version: !!str 24')),
  c('yaml: a second document', ['yaml-subset'], (t) => t.replace(/\n*$/, '\n') + '---\nname: Another document\n'),
  c('yaml: a document start marker', ['yaml-subset'], (t) => '---\n' + t),
  c('yaml: a tab', ['yaml-subset'], inTest((j) => once(j, '      - name: Run the tests\n', '\t- name: Run the tests\n'))),
  c('yaml: a flow map with a nested list', ['yaml-subset'], inDeploy((j) => once(j, '    concurrency:\n      group: pages\n      cancel-in-progress: false\n', '    concurrency: { group: [pages], cancel-in-progress: false }\n'))),
  c('yaml: a nested flow list', ['yaml-subset'], swap('branches: [main, v3-work]', 'branches: [main, [v3-work]]')),
  c('yaml: a repeated key', ['yaml-subset'], swap('permissions: {}\n', 'permissions: {}\n\npermissions:\n  contents: write\n')),
  c('yaml: folded text', ['yaml-subset'], swap('run: npm test\n', 'run: >\n          npm test\n')),
  c('yaml: a quoted key', ['yaml-subset'], inTest((j) => once(j, '        with:\n          persist-credentials: false\n', '        "with":\n          persist-credentials: false\n'))),
];
