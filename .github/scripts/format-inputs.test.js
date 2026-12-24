const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const workflow = fs.readFileSync(__dirname + '/../workflows/format-tests.yml', 'utf8');
const code = workflow.split('          script: |\n')[1].split('      # A successful workflow')[0];
const sha = c => c.repeat(40);
const INPUTS = { bin: sha('1'), contributions: sha('2'), migrations: sha('3'), workflow: sha('4') };

/** Run the actual workflow decision against a previous PR run and synthetic Git trees. */
async function plan({ tree = sha('a'), before = 'old', conclusion = 'success', receipt = sha('a'), changed = false,
  failed = false, unitFailed = false, unavailable = false, number = 7, action = 'synchronize', base = 'master',
  parents = ['old', 'base'], now = {}, treesGone = false } = {}) {
  const outputs = {};
  const context = { repo: {}, sha: 'preview', payload: { action, before,
    pull_request: { number, base: { ref: base, sha: 'base' }, head: { sha: 'head' } } } };
  const core = { setOutput(k, v) { outputs[k] = v; }, warning() {}, summary: { addRaw() { return this; }, async write() {} } };
  // The tested tree holds INPUTS. The preview holds the same unless `now` replaces or (with null) removes one.
  const inputs = root => ({ ...INPUTS, ...(root === sha('a') ? {} : now) });
  const listing = entries => Object.entries(entries).filter(([, s]) => s).map(([path, s]) => ({ path, sha: s }));
  const github = { rest: {
    git: {
      getCommit: async ({ commit_sha }) => ({ data: { tree: { sha: commit_sha === 'preview' ? tree : sha('a') },
        parents: parents.map(s => ({ sha: s })) } }),
      getTree: async ({ tree_sha }) => {
        if (treesGone) throw Error('not found');
        const [kind, root] = tree_sha.includes(':') ? tree_sha.split(':') : ['root', tree_sha];
        const { workflow: file, ...folders } = inputs(root);
        return { data: { tree: listing(kind === 'root' ? { ...folders, '.github': `github:${root}`, json: root }
          : kind === 'github' ? { workflows: `workflows:${root}`, 'fixes-docs': root }
            : { 'format-tests.yml': file, 'other.yml': root }) } };
      },
    },
    repos: { getContent: async ({ ref }) => ({ data: { sha: changed && ref === 'old' ? 'other' : 'trusted' } }) },
    actions: {
      listWorkflowRuns: async () => {
        if (unavailable) throw Error('no access');
        return { data: { workflow_runs: [{ id: 1, path: '.github/workflows/format-tests.yml', head_sha: 'old', conclusion }] } };
      },
      listJobsForWorkflowRun: async () => ({ data: { jobs: [
        { name: 'Format inputs', conclusion: 'success', steps: receipt ? [{ name: 'Tested PR #7 tree ' + receipt, conclusion: 'success' }] : [] },
        { name: 'Unit tests', conclusion: unitFailed ? 'failure' : 'success' },
        { name: 'MySQL round trip and export formats', conclusion: failed ? 'failure' : 'success' },
      ] } }),
    },
  } };
  await vm.runInNewContext('(async()=>{\n' + code + '\n})()', { context, core, github });
  return { all: outputs.reuse === 'true', roundTrip: outputs.round_trip === 'true' };
}
const FULL = { all: false, roundTrip: false };

test('only a full successful run on this PR and identical preview reuses both jobs', async () => {
  assert.deepEqual(await plan(), { all: true, roundTrip: true });
  for (const options of [{ before: 'different' }, { receipt: 'wrong' }, { number: 8 }, { changed: true }, { failed: true },
    { unitFailed: true }, { conclusion: 'cancelled' }, { unavailable: true }, { action: 'opened' }, { before: undefined, action: 'reopened' },
    { base: 'other' }]) {
    assert.deepEqual(await plan(options), FULL, JSON.stringify(options));
  }
});

test('a push that leaves every round-trip input unchanged reuses only the round trip', async () => {
  const push = { tree: sha('b'), parents: ['old'] };
  assert.deepEqual(await plan(push), { all: false, roundTrip: true });
  for (const name of Object.keys(INPUTS)) {
    assert.deepEqual(await plan({ ...push, now: { [name]: sha('9') } }), FULL, `${name} changed`);
    assert.deepEqual(await plan({ ...push, now: { [name]: null } }), FULL, `${name} missing`);
  }
  for (const options of [{ receipt: null }, { receipt: 'wrong' }, { number: 8 }, { changed: true }, { failed: true },
    { unitFailed: true }, { conclusion: 'cancelled' }, { unavailable: true }, { treesGone: true }, { before: 'different' },
    { action: 'opened' }, { base: 'other' }]) {
    assert.deepEqual(await plan({ ...push, ...options }), FULL, JSON.stringify(options));
  }
});

test('the compared folders are exactly what the round trip checks out', () => {
  const job = workflow.split('\n  round-trip:\n')[1];
  const fetched = [...job.matchAll(/sparse-checkout(?:: | add )(\/.*)/g)].flatMap(m => m[1].trim().split(' '));
  assert.deepEqual(fetched.map(p => p.replaceAll('/', '')).sort(), ['bin', 'contributions', 'migrations']);
  assert.match(code, /\['bin', 'contributions', 'migrations'\]/);
});

test('each job skips only on its own output and a reused run leaves no receipt', () => {
  const [unit, roundTrip] = workflow.split('\n  unit:\n')[1].split('\n  round-trip:\n');
  assert.equal(unit.includes('outputs.round_trip'), false);
  assert.equal(roundTrip.includes('outputs.reuse'), false);
  for (const [job, output] of [[unit, 'reuse'], [roundTrip, 'round_trip']]) {
    const steps = job.split('\n    steps:\n')[1].split(/\n(?=      - )/);
    assert.ok(steps[0].includes(`if: needs.inputs.outputs.${output} == 'true'`));
    for (const step of steps.slice(1)) assert.ok(step.includes(`if: needs.inputs.outputs.${output} != 'true'`), step);
  }
  assert.match(workflow, /if: steps\.plan\.outputs\.tree != '' && steps\.plan\.outputs\.round_trip != 'true'\n\s+run: echo 'Full format tests selected'/);
});
