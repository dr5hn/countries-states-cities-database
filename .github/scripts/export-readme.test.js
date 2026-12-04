'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

// Runs the workflow's "Update README.md" step on a copy of README.md with the given counts (plain digits, as MySQL
// returns them) and returns the original and updated text. `edit` can change the copy first, to simulate a README
// whose format has drifted.
function runReadmeStep(counts, edit = (text) => text) {
  const root = path.resolve(__dirname, '../..');
  const original = edit(fs.readFileSync(path.join(root, 'README.md'), 'utf8'));
  const workflow = fs.readFileSync(path.join(root, '.github/workflows/export.yml'), 'utf8');
  const step = workflow.split('      - name: Update README.md\n')[1].split('\n      - name:')[0];
  const commands = step.split('        run: |\n')[1].replace(/^          /gm, '');
  const temp = fs.mkdtempSync(path.join(__dirname, '.readme-test-'));
  try {
    fs.writeFileSync(path.join(temp, 'README.md'), original);
    // BSD sed needs an explicit empty backup suffix; the workflow uses GNU sed.
    const script = commands.replaceAll('sed -i ', process.platform === 'darwin' ? "sed -i '' " : 'sed -i ');
    execFileSync('bash', ['-e', '-c', script], { cwd: temp, env: { ...process.env, ...counts } });
    return { original, updated: fs.readFileSync(path.join(temp, 'README.md'), 'utf8') };
  } finally {
    fs.rmSync(temp, { recursive: true });
  }
}

test('export workflow refreshes every README figure, with thousands separators', () => {
  const { original, updated } = runReadmeStep({
    region_count: '7', subregion_count: '23', country_count: '251', state_count: '5400', city_count: '180123',
    county_count: '3414', postcode_count: '800001', postcode_country_count: '120', current_date: 'January 01, 2027',
  });
  const expected = [
    'Total Regions : 7 <br>',
    'Total Sub Regions : 23 <br>',
    'Total Countries : 251 <br>',
    'Total States/Regions/Municipalities : 5,400 <br>',
    'Total Counties : 3,414 <br>',
    'Total Cities/Towns/Districts : 180,123 <br>',
    'Total Postcodes : 800,001 (120 countries) <br>',
    'Last Updated On: January 01, 2027',
    '- **251** countries · **5,400** states / regions · **3,414** counties · **180,123** cities · **800,001** postcodes ' +
      'across 120 countries',
  ];
  const lines = updated.split('\n');
  for (const line of expected) assert.ok(lines.includes(line), `README is missing the line: ${line}`);
  // Only figure lines change: every other line stays exactly as it was.
  const before = original.split('\n');
  assert.equal(lines.length, before.length);
  const changed = lines.filter((line, i) => line !== before[i]);
  for (const line of changed) assert.ok(expected.includes(line), `an unexpected line changed: ${line}`);
});

test('README totals block lists counties between states and cities', () => {
  const readme = fs.readFileSync(path.resolve(__dirname, '../..', 'README.md'), 'utf8');
  assert.match(readme, /Total States\/Regions\/Municipalities : [0-9,]+ <br>\nTotal Counties : [0-9,]+ <br>\n/);
  assert.match(readme, /Total Counties : [0-9,]+ <br>\nTotal Cities\/Towns\/Districts : [0-9,]+ <br>\n/);
});

test('export workflow fails when a README figure line no longer matches, instead of leaving it stale', () => {
  const counts = {
    region_count: '6', subregion_count: '22', country_count: '250', state_count: '5327', city_count: '172349',
    county_count: '14120', postcode_count: '728556', postcode_country_count: '117', current_date: 'January 01, 2027',
  };
  // Each of these format drifts makes one sed miss its line; the step must stop rather than finish with a stale figure.
  const drifts = [
    (t) => t.replace(/Total Counties : ([0-9,]+) <br>/, 'Total Counties: $1 <br>'),
    (t) => t.replace(/Total Cities\/Towns\/Districts : ([0-9,]+) <br>/, 'Total Cities/Towns/Districts : $1k <br>'),
    (t) => t.replace(/\*\*([0-9,]+)\*\* cities/, '**$1+** cities'),
    (t) => t.replace(/\*\*([0-9,]+)\*\* postcodes across/, '**$1** postcodes in'),
  ];
  for (const drift of drifts) {
    assert.throws(() => runReadmeStep(counts, drift), undefined, `no failure for drift ${drift}`);
  }
  // And the unchanged README still passes with the same counts.
  assert.doesNotThrow(() => runReadmeStep(counts));
});

test('export workflow stops instead of writing a blank count into the README', () => {
  assert.throws(() => runReadmeStep({
    region_count: '6', subregion_count: '22', country_count: '250', state_count: '', city_count: '172237',
    county_count: '14058', postcode_count: '728556', postcode_country_count: '117', current_date: 'January 01, 2027',
  }));
});

test('export workflow compresses, requires and checksums every county_states companion (v5)', () => {
  const root = path.resolve(__dirname, '../..');
  const workflow = fs.readFileSync(path.join(root, '.github/workflows/export.yml'), 'utf8');
  const step = (name) => workflow.split(`      - name: ${name}\n`)[1].split('\n      - name:')[0];
  const compress = step('Compress All Large Files');
  const required = step('Check every file a release carries');
  const packaged = step('Package the build with its checksums');
  for (const file of ['csv/county_states.csv', 'sql/county_states.sql', 'psql/county_states.sql', 'sqlite/county_states.sqlite3',
    'sqlserver/county_states.sql']) {
    assert.ok(compress.includes(` ${file} `) || compress.includes(` ${file};`), `${file} is not compressed`);
    assert.match(required, new RegExp(`^\\s+${file.replace(/[.+]/g, '\\$&')}\\.gz$`, 'm'), `${file}.gz is not required`);
    assert.match(packaged, new RegExp(`^\\s+${file.replace(/[.+]/g, '\\$&')}\\.gz$`, 'm'), `${file}.gz is not checksummed`);
  }
  assert.match(required, /check_county_states_csv\.py/, 'the CSV companion is not compared with json/counties.json');
});

test('the publish step expects exactly as many exports as the build checksums and the release gate require', () => {
  const root = path.resolve(__dirname, '../..');
  const workflow = fs.readFileSync(path.join(root, '.github/workflows/export.yml'), 'utf8');
  const step = (name) => workflow.split(`      - name: ${name}\n`)[1].split('\n      - name:')[0];
  const listed = (body, name) => body.split(`${name}=(\n`)[1].split('\n          )')[0].split(/\s+/).filter(Boolean);
  const built = listed(step('Package the build with its checksums'), 'files').filter((f) => f.endsWith('.gz') && f !== 'export-small-files.tar.gz');
  const required = listed(step('Check every file a release carries'), 'required');
  const placement = step('Verify and place the build');
  const counts = [...placement.matchAll(/-eq (\d+)\b|expected (\d+) exports/g)].map((m) => Number(m[1] || m[2]));
  assert.deepEqual([...required].sort(), [...built].sort(), 'the release gate and the checksum list name different exports');
  assert.ok(counts.length >= 2, 'the placement step has no expected export count');
  for (const n of counts) assert.equal(n, built.length, `the placement step expects ${n} exports; the build lists ${built.length}`);
});
