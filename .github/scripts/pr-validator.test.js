'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const workflow = fs.readFileSync(path.resolve(__dirname, '../workflows/pr-validator.yml'), 'utf8');
const report = workflow.split('      - name: Post validation report')[1].split('          script: |\n')[1].split('\n      # Slack')[0];

/** Run the actual report with a read-only fork token and capture the job verdict. */
async function verdict(overrides) {
  const env = { DIFF_OUTCOME: 'success', SCHEMA_OUTCOME: 'success', CROSSREF_OUTCOME: 'success',
    COORD_OUTCOME: 'success', DUP_OUTCOME: 'success', URL_OUTCOME: 'success', ...overrides };
  const result = {};
  const core = {
    warning() {},
    setOutput(key, value) { result[key] = value; },
    summary: { addRaw(text) { result.text = text; return this; }, async write() {} },
  };
  await vm.runInNewContext(`(async () => {\n${report}\n})()`, {
    process: { env }, core, github: { rest: { issues: {} } }, context: { repo: {}, payload: { pull_request: {} } },
  });
  return result;
}

test('drafts become eligible when ready and reopened PRs run again', () => {
  for (const event of ['ready_for_review', 'reopened']) assert.match(workflow, new RegExp('types: .*' + event));
});

test('errors and incomplete checks fail even if the report cannot be posted', async () => {
  assert.match(workflow, /id: report\s/);
  assert.match(workflow, /if: always\(\) && steps\.report\.outputs\.passed != 'true'[^]*exit 1/);
  for (const env of [{ SCHEMA_ERROR_COUNT: '1' }, { CROSSREF_ERROR_COUNT: '1' }, { DIFF_ANALYSIS_INCOMPLETE: 'true' },
    { SCHEMA_OUTCOME: 'failure' }, { CROSSREF_OUTCOME: 'failure' }, { COORD_OUTCOME: 'failure' },
    { DUP_OUTCOME: 'failure' }, { URL_OUTCOME: 'skipped' }]) {
    const result = await verdict(env);
    assert.equal(result.passed, 'false', JSON.stringify(env));
    assert.doesNotMatch(result.text, /Ready for review/);
  }
});

test('unreachable sources and coordinate warnings remain advisory', async () => {
  const result = await verdict({ URL_ERRORS: '["Timeout"]', COORD_WARNING_COUNT: '1' });
  assert.equal(result.passed, 'true');
  assert.match(result.text, /2 warning/);
  assert.match((await verdict({})).text, /All checks passed/);
});

test('large data checkout covers parent changes and both sides of postcode renames', async () => {
  const script = workflow.split('      - name: Fetch large tables for data checks')[1]
    .split('          script: |\n')[1].split('      - name: Test validation scripts')[0];
  const cities = ['/contributions/cities/'];
  const both = [...cities, '/contributions/postcodes/'];
  for (const [filename, previous_filename, expected] of [
    ['.github/scripts/utils.js', undefined, []],
    ['contributions/README.md', undefined, []],
    ['contributions/postcodes/README.md', undefined, []],
    ['contributions/postcodes/README.md', 'contributions/postcodes/FR.json', both],
    ['contributions/states/states.json', undefined, cities],
    ['contributions/cities/FR.json', undefined, cities],
    ['contributions/postcodes/FR.json', undefined, both],
    ['archive/FR.json', 'contributions/postcodes/FR.json', both],
  ]) {
    const calls = [];
    await vm.runInNewContext(`(async () => {\n${script}\n})()`, {
      require: () => ({ listChangedFiles: async () => [{ filename, previous_filename }] }),
      context: { payload: {} }, github: {}, exec: { exec: (cmd, args) => calls.push([cmd, ...args]) },
    });
    assert.deepEqual(calls, expected.length ? [['git', 'sparse-checkout', 'add', ...expected]] : []);
  }
});
