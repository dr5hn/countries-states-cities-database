const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const workflow = fs.readFileSync(__dirname + '/../workflows/format-tests.yml', 'utf8');
const code = workflow.split('          script: |\n')[1].split('      # A successful workflow')[0];

/** Run the actual workflow decision against a previous PR run and synthetic Git trees. */
async function reuse({ tree = 'a'.repeat(40), before = 'old', conclusion = 'success',
  receipt = 'a'.repeat(40), changed = false, failed = false, unavailable = false, number = 7 } = {}) {
  const outputs = {};
  const context = { repo: {}, sha: 'preview', payload: { action: 'synchronize', before,
    pull_request: { number, base: { ref: 'master', sha: 'base' }, head: { sha: 'head' } } } };
  const core = { setOutput(k, v) { outputs[k] = v; }, warning() {}, summary: { addRaw() { return this; }, async write() {} } };
  const github = { rest: {
    git: { getCommit: async ({ commit_sha }) => ({ data: { tree: { sha: commit_sha === 'preview' ? tree : 'a'.repeat(40) },
      parents: [{ sha: 'old' }, { sha: 'base' }] } }) },
    repos: { getContent: async ({ ref }) => ({ data: { sha: changed && ref === 'old' ? 'other' : 'trusted' } }) },
    actions: {
      listWorkflowRuns: async () => {
        if (unavailable) throw Error('no access');
        return { data: { workflow_runs: [{ id: 1, path: '.github/workflows/format-tests.yml', head_sha: 'old', conclusion }] } };
      },
      listJobsForWorkflowRun: async () => ({ data: { jobs: [
        { name: 'Format inputs', conclusion: 'success', steps: [{ name: 'Tested PR #7 tree ' + receipt, conclusion: 'success' }] },
        { name: 'Unit tests', conclusion: 'success' },
        { name: 'MySQL round trip and export formats', conclusion: failed ? 'failure' : 'success' },
      ] } }),
    },
  } };
  await vm.runInNewContext('(async()=>{\n' + code + '\n})()', { context, core, github });
  return outputs.reuse === 'true';
}

test('only a full successful run on this PR and identical preview is reusable', async () => {
  assert.equal(await reuse(), true);
  for (const options of [{ tree: 'b'.repeat(40) }, { before: 'different' }, { receipt: 'wrong' },
    { number: 8 }, { changed: true }, { failed: true }, { conclusion: 'cancelled' }, { unavailable: true }]) {
    assert.equal(await reuse(options), false, JSON.stringify(options));
  }
});
