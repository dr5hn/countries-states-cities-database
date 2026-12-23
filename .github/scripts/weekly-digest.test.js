'use strict';

// Runs the weekly digest's github-script step against a stand-in GitHub client, so the changelog entries can be
// checked without a network, git or Slack.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const WORKFLOW = fs.readFileSync(path.resolve(__dirname, '../workflows/weekly-digest.yml'), 'utf8');
const SCRIPT = WORKFLOW.split('          script: |\n')[1].split('\n').map((line) => line.replace(/^ {12}/, '')).join('\n');
const daysAgo = (n) => new Date(Date.now() - n * 24 * 60 * 60 * 1000).toISOString();

// Runs the step. `closed` are closed pull requests, newest update first, each with its `files`; pages hold 100 items,
// as on GitHub. `failFiles` are the ones whose file list fails, and `trees` gives the contributions/ folder at a commit
// ({ path: hash }) for the fallback. Returns the changelog written (null if none), the warnings and how many closed pages were read.
async function run({ closed, changelog = '# Changelog\n\n## 2000-01\n- old\n', failFiles = [], trees = {} }) {
  const calls = { written: null, warnings: [], closedPages: 0, digest: null };
  const list = async ({ state }) => ({ data: state === 'open' ? [] : closed.slice(0, 100) });
  const listFiles = async ({ pull_number: n }) => ({ data: filesOf(n).slice(0, 100) });
  const filesOf = (n) => {
    if (failFiles.includes(n)) throw new Error('Bad gateway');
    return closed.find((p) => p.number === n).files;
  };
  const github = {
    rest: {
      pulls: { list, listFiles, create: async () => ({ data: { number: 1 } }), merge: async () => {} },
      issues: { listForRepo: async () => ({ data: [] }) },
      git: {
        getCommit: async ({ commit_sha: sha }) => ({ data: { parents: [{ sha: `${sha}-parent` }] } }),
        getTree: async ({ tree_sha: name, recursive }) => {
          assert.equal(recursive, '1');
          const tree = trees[name.replace(/:contributions$/, '')];
          if (!tree) throw new Error('Not Found');
          return { data: { truncated: Boolean(tree.truncated),
            tree: Object.entries(tree).map(([path, sha]) => ({ type: 'blob', path, sha })) } };
        },
      },
    },
    paginate: async (method, params, mapFn = (res) => res.data) => {
      const all = method === listFiles ? filesOf(params.pull_number) : closed;
      const out = [];
      let stop = false;
      for (let i = 0; i < Math.max(all.length, 1) && !stop; i += 100) {
        if (method === list) calls.closedPages++;
        out.push(...mapFn({ data: all.slice(i, i + 100) }, () => { stop = true; }));
      }
      return out;
    },
  };
  const core = { info: (m) => { if (m.startsWith('{')) calls.digest = m; }, warning: (m) => calls.warnings.push(m) };
  const requireStub = (name) => {
    if (name === 'fs') {
      return { existsSync: () => true, readFileSync: () => changelog, writeFileSync: (_, text) => { calls.written = text; } };
    }
    if (name === 'child_process') return { execSync: () => '' };
    return require(name);
  };
  const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
  await new AsyncFunction('github', 'context', 'core', 'process', 'require', SCRIPT)(
    github, { repo: { owner: 'dr5hn', repo: 'x' } }, core, { env: {} }, requireStub);
  return calls;
}

const pr = (number, days, names = ['contributions/cities/CN.json'], extra = {}) => ({
  number, title: `Fix ${number}`, html_url: `https://github.com/x/y/pull/${number}`, user: { login: 'someone' },
  merged_at: daysAgo(days), updated_at: daysAgo(days),
  files: names.map((filename) => ({ filename, status: 'modified' })), ...extra,
});
const listed = (calls) => [...(calls.written || '').matchAll(/PR \[#(\d+)\]/g)].map((m) => Number(m[1]));

test('a week with more than 100 merged pull requests lists every one', async () => {
  const closed = Array.from({ length: 250 }, (_, i) => pr(1000 - i, i / 50));
  assert.equal(listed(await run({ closed })).length, 250);
});

test('reading stops at the first page that reaches back past the two-week window', async () => {
  const calls = await run({ closed: Array.from({ length: 500 }, (_, i) => pr(1000 - i, i / 10)) });
  assert.equal(calls.closedPages, 2);
  assert.ok(listed(calls).length >= 139);
});

test('a data file after 100 evidence files is still found', async () => {
  const names = [...Array.from({ length: 150 }, (_, i) => `.github/fixes-docs/${i}.json`), 'contributions/cities/NP.json'];
  assert.match((await run({ closed: [pr(7, 1, names)] })).written, /PR \[#7\].*: Updated cities \(NP\) \(by @someone\)/);
});

test('a pull request merged just before last week\'s run window is caught, and listed ones are not repeated', async () => {
  const changelog = '# Changelog\n\n## 2000-01\n- PR [#8](x): old\n';
  const calls = await run({ closed: [pr(9, 7.05), pr(8, 7.1)], changelog });
  assert.deepEqual(listed(calls).sort(), [8, 9]);
  assert.match(calls.digest, /Merged This Week:\* 0/);
});

test('counties and postcodes are listed; other files are not', async () => {
  const calls = await run({ closed: [pr(5, 1, ['contributions/counties/AT.json', 'contributions/postcodes/PK.json']),
    pr(4, 2, ['contributions/README.md', 'bin/console'])] });
  assert.deepEqual(listed(calls), [5]);
  assert.match(calls.written, /Updated counties, Updated postcodes \(AT, PK\)/);
});

test('a failed file lookup is logged and does not stop the rest', async () => {
  const calls = await run({ closed: [pr(3, 1), pr(2, 1)], failFiles: [3] });
  assert.deepEqual(listed(calls), [2]);
  assert.match(calls.warnings.join('\n'), /#3/);
});

test('a pull request whose diff is too large is read from the folder before and after its merge', async () => {
  const trees = { 'm2-parent': { 'postcodes/PT.json': 'a', 'cities/PT.json': 'c', 'README.md': 'r' },
    m2: { 'postcodes/PT.json': 'b', 'cities/PT.json': 'c', 'README.md': 's', 'counties/PT.json': 'n' } };
  const calls = await run({ closed: [pr(2, 1, [], { merge_commit_sha: 'm2' })], failFiles: [2], trees });
  assert.match(calls.written, /PR \[#2\].*: Added counties, Updated postcodes \(PT\) \(by @someone\)/);
  assert.ok(!calls.warnings.some((w) => w.includes('#2')));
});

test('a folder listing that GitHub cut short is not trusted', async () => {
  const trees = { 'm2-parent': { 'cities/PT.json': 'a' }, m2: { 'cities/PT.json': 'b', truncated: true } };
  const calls = await run({ closed: [pr(2, 1, [], { merge_commit_sha: 'm2' })], failFiles: [2], trees });
  assert.equal(calls.written, null);
  assert.match(calls.warnings.join('\n'), /#2.*cut short/);
});

test('a closed pull request that was never merged is not listed', async () => {
  assert.equal((await run({ closed: [pr(6, 1, undefined, { merged_at: null })] })).written, null);
});
