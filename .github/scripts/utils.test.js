'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { getEntityType, isWithinBounds, normalizePostcodeCode, validateRecord } = require('./utils');

const postcode = {
  code: 'SW1A 1AA',
  country_id: 232,
  country_code: 'GB',
  type: 'street',
};

test('normalizes postcode codes for indexed lookup', () => {
  assert.equal(normalizePostcodeCode(' sw1a   1aa '), 'SW1A 1AA');
});

test('accepts a canonical postcode and current source type', () => {
  assert.deepEqual(validateRecord(postcode, 'postcodes', 0).errors, []);
});

test('blocks non-canonical postcode codes', () => {
  const { errors } = validateRecord({ ...postcode, code: ' sw1a   1aa ' }, 'postcodes', 0);
  assert.equal(errors.length, 1);
  assert.match(errors[0], /expected "SW1A 1AA"/);
});


test('bounds: a plain box, with and without the buffer', () => {
  const box = { minLat: 36.0, maxLat: 43.79, minLon: -9.3, maxLon: 4.33 };
  assert.equal(isWithinBounds(40.4, -3.7, box), true); // Madrid
  assert.equal(isWithinBounds(28.1, -16.7, box, 0.45), false); // Tenerife, outside the mainland box
  assert.equal(isWithinBounds(43.9, 0, box, 0.45), true); // within the buffer
});

test('bounds: several boxes cover remote territories', () => {
  const es = [
    { minLat: 36.0, maxLat: 43.79, minLon: -9.3, maxLon: 4.33 },
    { minLat: 27.6, maxLat: 29.5, minLon: -18.2, maxLon: -13.3 },
  ];
  assert.equal(isWithinBounds(28.1, -16.7, es, 0.45), true); // Tenerife
  assert.equal(isWithinBounds(41.4, 2.2, es, 0.45), true); // Barcelona
  assert.equal(isWithinBounds(18.4, -66.1, es, 0.45), false); // San Juan, Puerto Rico
});

test('bounds: a box crossing the 180° meridian', () => {
  const ru = { minLat: 41.19, maxLat: 81.86, minLon: 19.64, maxLon: -169.05 };
  assert.equal(isWithinBounds(55.75, 37.62, ru, 0.45), true); // Moscow
  assert.equal(isWithinBounds(64.73, 177.5, ru, 0.45), true); // Anadyr, east of 170°E
  assert.equal(isWithinBounds(66.0, -170.0, ru, 0.45), true); // Chukotka, west of 180°
  assert.equal(isWithinBounds(55.0, 0.0, ru, 0.45), false); // North Sea
  assert.equal(isWithinBounds(40.0, 60.0, ru, 0.45), false); // south of the box
});

test('bounds: the buffer wraps across the 180° meridian', () => {
  const east = { minLat: -1, maxLat: 1, minLon: 179, maxLon: 179.9 };
  assert.equal(isWithinBounds(0, -179.9, east, 0.45), true); // 0.2° past the east edge
  assert.equal(isWithinBounds(0, -179.3, east, 0.45), false); // 0.8° past it
  const west = { minLat: -1, maxLat: 1, minLon: -179.9, maxLon: -179 };
  assert.equal(isWithinBounds(0, 179.9, west, 0.45), true); // 0.2° past the west edge
  const nearlyAll = { minLat: -1, maxLat: 1, minLon: -179.5, maxLon: 179.5 };
  assert.equal(isWithinBounds(0, 180, nearlyAll, 0.45), false); // 0.5° from both edges: in the 0.1° gap
  assert.equal(isWithinBounds(0, 180, nearlyAll, 0.5), true); // buffered width reaches 360°: every longitude
  assert.equal(isWithinBounds(5, 0, nearlyAll, 0.5), false); // latitude still applies
});

const bounds = require('../data/country-bounds.json');

test('bounds: FR southern islands are inside, Madagascar and Mozambique are not', () => {
  const B = 0.45; // validate-coordinates.js BUFFER_DEGREES
  assert.equal(isWithinBounds(-49.237442, 69.622759, bounds.FR, B), true); // TAAF state record (Kerguelen)
  assert.equal(isWithinBounds(-49.35, 70.22, bounds.FR, B), true); // Port-aux-Français, Kerguelen
  assert.equal(isWithinBounds(-46.4075, 51.7575, bounds.FR, B), true); // Île de la Possession, Crozet
  assert.equal(isWithinBounds(-37.825833, 77.554722, bounds.FR, B), true); // Île Amsterdam
  assert.equal(isWithinBounds(-38.73, 77.522222, bounds.FR, B), true); // Île Saint-Paul
  assert.equal(isWithinBounds(-22.368333, 40.363333, bounds.FR, B), true); // Europa
  assert.equal(isWithinBounds(-21.4825, 39.671944, bounds.FR, B), true); // Bassas da India
  assert.equal(isWithinBounds(-17.054444, 42.725, bounds.FR, B), true); // Juan de Nova
  assert.equal(isWithinBounds(-11.55, 47.333333, bounds.FR, B), true); // Glorioso Islands
  assert.equal(isWithinBounds(-15.892222, 54.524722, bounds.FR, B), true); // Tromelin
  assert.equal(isWithinBounds(-18.91368, 47.53613, bounds.FR, B), false); // Antananarivo, Madagascar
  assert.equal(isWithinBounds(-14.56257, 40.68538, bounds.FR, B), false); // Nacala, Mozambique
});

test('bounds: CN Paracel and Spratly records are inside, Borneo is not', () => {
  const B = 0.45;
  assert.equal(isWithinBounds(16.8322714, 112.3338391, bounds.CN, B), true); // Sansha (Woody Island)
  assert.equal(isWithinBounds(16.4811321, 111.9302363, bounds.CN, B), true); // Xisha district
  assert.equal(isWithinBounds(9.5453158, 112.8869688, bounds.CN, B), true); // Nansha district (Fiery Cross Reef)
  assert.equal(isWithinBounds(9.916667, 115.533333, bounds.CN, B), true); // Mischief Reef
  assert.equal(isWithinBounds(5.9749, 116.0724, bounds.CN, B), false); // Kota Kinabalu, Malaysia
  assert.equal(isWithinBounds(4.39928, 113.99163, bounds.CN, B), false); // Miri, Malaysia
});

test('type_local is a known optional field on cities and states', () => {
  const city = {
    name: 'Strasbourg', state_id: 5035, state_code: '67', country_id: 75, country_code: 'FR',
    latitude: '48.58', longitude: '7.75', type: 'municipality', type_local: 'commune', level: 4,
  };
  const state = { name: 'Bas-Rhin', country_id: 75, country_code: 'FR', type: 'metropolitan department', type_local: 'département', level: 2 };
  assert.deepEqual(validateRecord(city, 'cities', 0), { errors: [], warnings: [] });
  assert.deepEqual(validateRecord(state, 'states', 0), { errors: [], warnings: [] });
});

test('an over-long type_local is flagged', () => {
  const city = {
    name: 'X', state_id: 1, state_code: 'X', country_id: 1, country_code: 'FR',
    latitude: '1', longitude: '1', type_local: 'x'.repeat(192),
  };
  assert.match(validateRecord(city, 'cities', 0).warnings.join('\n'), /type_local.*191/);
});

test('type_local is a known optional field on counties', () => {
  const county = {
    name: 'Arrondissement de Strasbourg', state_id: 5035, state_code: '67', country_id: 75, country_code: 'FR',
    latitude: '48.58', longitude: '7.75', type: 'administrative district', type_local: 'arrondissement', level: 3,
  };
  assert.deepEqual(validateRecord(county, 'counties', 0), { errors: [], warnings: [] });
});

test('population_year is a known optional field on cities', () => {
  const city = {
    name: 'Strasbourg', state_id: 5035, state_code: '67', country_id: 75, country_code: 'FR',
    latitude: '48.58', longitude: '7.75', population: 291313, population_year: 2022,
  };
  assert.deepEqual(validateRecord(city, 'cities', 0), { errors: [], warnings: [] });
});

test('population_year is a known optional field on states and counties', () => {
  const state = { name: 'Punjab', country_id: 101, country_code: 'IN', population: 27743338 };
  const county = {
    name: 'Orange County', state_id: 1416, state_code: 'CA', country_id: 233, country_code: 'US',
    latitude: '33.67', longitude: '-117.78', population: 3186989,
  };
  for (const [record, entity] of [[state, 'states'], [county, 'counties']]) {
    assert.deepEqual(validateRecord(record, entity, 0), { errors: [], warnings: [] }, `${entity} without the year`);
    assert.deepEqual(validateRecord({ ...record, population_year: 2020 }, entity, 0), { errors: [], warnings: [] });
    for (const year of [new Date().getFullYear() + 1, 22, '2020', [2020]]) {
      assert.match(validateRecord({ ...record, population_year: year }, entity, 0).warnings.join('\n'), /population_year/, JSON.stringify(year));
    }
  }
});

test('a population_year that is not a past year is flagged', () => {
  const base = {
    name: 'X', state_id: 1, state_code: 'X', country_id: 1, country_code: 'FR',
    latitude: '1', longitude: '1', population: 1000,
  };
  for (const year of [new Date().getFullYear() + 1, 22, '2022a', 2022.5, '2022', [2022], ['2022'], [[2022]], true]) {
    assert.match(validateRecord({ ...base, population_year: year }, 'cities', 0).warnings.join('\n'), /population_year/, JSON.stringify(year));
  }
});

test('every field used in states.json and countries.json is known to the schema', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  for (const [file, entity] of [['states/states.json', 'states'], ['countries/countries.json', 'countries']]) {
    const records = JSON.parse(fs.readFileSync(path.join(__dirname, '../../contributions', file), 'utf8'));
    const unknown = new Set();
    records.forEach((r, i) => validateRecord(r, entity, i).warnings
      .forEach((w) => { const m = w.match(/unknown field "(.+)"/); if (m) unknown.add(m[1]); }));
    assert.deepEqual([...unknown], [], `${file} has fields the schema does not know`);
  }
});

test('real canonical US county records produce no warnings', () => {
  const records = require('../../contributions/counties/US.json');
  assert.ok(records.length > 0);
  for (const [index, record] of records.entries()) {
    assert.deepEqual(validateRecord(record, 'counties', index), { errors: [], warnings: [] });
  }
});

test('an ID-only county (a new child county) does not warn; other partial sets do', () => {
  const record = require('../../contributions/counties/US.json')[0];
  const idOnly = { ...record };
  for (const key of ['created_at', 'updated_at', 'flag']) delete idOnly[key];
  assert.doesNotMatch(validateRecord(idOnly, 'counties', 0).warnings.join('\n'), /partial auto-managed/);
  for (const fields of [['id', 'flag'], ['id', 'created_at', 'flag']]) {
    const partial = { ...record };
    for (const key of ['id', 'created_at', 'updated_at', 'flag']) {
      if (!fields.includes(key)) delete partial[key];
    }
    assert.match(validateRecord(partial, 'counties', 0).warnings.join('\n'), /partial auto-managed/);
  }
});

// v5: cities without a state (countries with no states, e.g. Western Sahara)
const city = (extra) => ({ name: 'Smara', country_id: 244, country_code: 'EH', latitude: '26.74', longitude: '-11.67', ...extra });

test('a city may have state_id and state_code both null', () => {
  const { errors } = validateRecord(city({ state_id: null, state_code: null }), 'cities', 0);
  assert.deepEqual(errors, []);
});

test('a half-null state pair is an error', () => {
  const a = validateRecord(city({ state_id: null, state_code: 'XX' }), 'cities', 0).errors;
  const b = validateRecord(city({ state_id: 5, state_code: null }), 'cities', 0).errors;
  assert.ok(a.some((e) => e.includes('must both be set or both be null')));
  assert.ok(b.some((e) => e.includes('must both be set or both be null')));
});

test('the state keys stay required even when null is allowed', () => {
  const { errors } = validateRecord(city({}), 'cities', 0);
  assert.ok(errors.some((e) => e.includes('missing required field "state_id"')));
  assert.ok(errors.some((e) => e.includes('missing required field "state_code"')));
});

test('a set state pair keeps its rules (positive id, non-empty code)', () => {
  const zero = validateRecord(city({ state_id: 0, state_code: 'XX' }), 'cities', 0).errors;
  const empty = validateRecord(city({ state_id: 5, state_code: ' ' }), 'cities', 0).errors;
  assert.ok(zero.some((e) => e.includes('must be positive')));
  assert.ok(empty.some((e) => e.includes('must not be empty')));
});

// v5 (decision B6): a county of several regions has no state of its own and lists its regions
const nzCounty = (extra) => ({ id: 9, name: 'Waitomo District', state_id: null, state_code: null, country_id: 158, country_code: 'NZ',
  latitude: '-38.35', longitude: '175.18', created_at: '2026-10-13T08:29:06', updated_at: '2026-10-13T08:29:06', flag: 1, ...extra });
const regions = [{ state_id: 4060, state_code: 'MWT' }, { state_id: 4061, state_code: 'WKO' }];

test('a county with no state needs two or more regions in states', () => {
  assert.deepEqual(validateRecord(nzCounty({ states: regions }), 'counties', 0), { errors: [], warnings: [] });
  for (const states of [undefined, null, [], [regions[0]], [regions[0], regions[0]]]) {
    const { errors } = validateRecord(nzCounty({ states }), 'counties', 0);
    assert.ok(errors.some((e) => e.includes('two or more distinct regions')), JSON.stringify(states));
  }
});

test('each listed region is a positive state_id and a non-empty state_code, nothing else', () => {
  for (const bad of [{ state_id: '4061', state_code: 'WKO' }, { state_id: 4061, state_code: '' }, { state_id: 4061 },
    { state_id: 4061, state_code: 'WKO', name: 'Waikato' }, 'WKO']) {
    const { errors } = validateRecord(nzCounty({ states: [regions[0], bad] }), 'counties', 0);
    assert.ok(errors.some((e) => e.includes('each region in states')), JSON.stringify(bad));
  }
});

test('a county of several regions needs an explicit positive integer id', () => {
  for (const id of [undefined, null, '9', 0, 9.5]) {
    const { errors } = validateRecord(nzCounty({ id, states: regions }), 'counties', 0);
    assert.ok(errors.some((e) => e.includes('needs an explicit positive integer id')), JSON.stringify(id));
  }
});

test('countyShapeErrors reports missing pair keys and half pairs as well as list rules', () => {
  const { countyShapeErrors } = require('./utils');
  const { state_id: _s, ...noStateKey } = nzCounty({ states: regions });
  assert.deepEqual(countyShapeErrors(nzCounty({ states: regions }), 'c'), []);
  assert.match(countyShapeErrors(noStateKey, 'c').join('\n'), /state_id and state_code are required/);
  assert.match(countyShapeErrors(nzCounty({ state_code: 'WKO', states: regions }), 'c').join('\n'), /both be set or both be null/);
  assert.match(countyShapeErrors(nzCounty({ states: [regions[0]] }), 'c').join('\n'), /two or more distinct regions/);
});

test('a county with its own state cannot also list states; a half pair is still an error', () => {
  const both = validateRecord(nzCounty({ state_id: 4061, state_code: 'WKO', states: regions }), 'counties', 0).errors;
  assert.ok(both.some((e) => e.includes('cannot also list states')));
  const half = validateRecord(nzCounty({ state_code: 'WKO', states: regions }), 'counties', 0).errors;
  assert.ok(half.some((e) => e.includes('must both be set or both be null')));
  assert.deepEqual(validateRecord(nzCounty({ state_id: 4061, state_code: 'WKO' }), 'counties', 0).errors, []);
});


test('a city state_id must be a JSON number (no strings, booleans, arrays or fractions)', () => {
  for (const bad of ['1', true, [1], { id: 1 }, 1.5]) {
    const { errors } = validateRecord(city({ state_id: bad, state_code: 'XX' }), 'cities', 0);
    assert.ok(errors.length > 0, `accepted ${JSON.stringify(bad)}`);
  }
  assert.deepEqual(validateRecord(city({ state_id: 7, state_code: 'XX' }), 'cities', 0).errors, []);
});

// Changed-file listing: the API first, git when GitHub cannot or will not list them all (very large data PRs).
const os = require('node:os');
const { getOctokit } = require('@actions/github');
const { listChangedFiles, baseJson } = require('./utils');
const { mergeRepo, inDir } = require('./merge-fixture');
const context = { repo: { owner: 'fixture', repo: 'fixture' } };
const refused = { rest: { pulls: { listFiles: async () => { throw new Error('Sorry, this diff is taking too long to generate.'); } } } };
const GIT_LIST = [
  { filename: 'contributions/postcodes/XX.json', status: 'removed' },
  { filename: 'contributions/postcodes/YY.json', status: 'added' },
  { filename: 'contributions/states/states.json', status: 'modified' },
];

test('listChangedFiles follows every API page, 100 files at a time', async () => {
  const pages = [Array.from({ length: 100 }, (_, i) => ({ filename: `contributions/cities/C${i}.json`, status: 'modified' })),
    [{ filename: 'contributions/states/states.json', status: 'modified' }]];
  const requests = [];
  const fetch = async (url) => {
    const u = new URL(url);
    requests.push(u);
    const page = Number(u.searchParams.get('page') || 1);
    const headers = { 'content-type': 'application/json' };
    if (page < pages.length) headers.link = `<https://api.github.com/repos/fixture/fixture/pulls/7/files?per_page=100&page=${page + 1}>; rel="next"`;
    return new Response(JSON.stringify(pages[page - 1]), { status: 200, headers });
  };
  const files = await listChangedFiles(getOctokit('test-token', { request: { fetch } }), context, { number: 7 });
  assert.equal(files.length, 101);
  assert.equal(files[100].filename, 'contributions/states/states.json');
  assert.equal(requests[0].pathname, '/repos/fixture/fixture/pulls/7/files');
  assert.equal(requests[0].searchParams.get('per_page'), '100');
  assert.equal(requests.length, 2);
});

test('listChangedFiles reads the PR from git when GitHub cannot produce the diff', async () => {
  const { dir, head } = mergeRepo();
  assert.deepEqual(await inDir(dir, () => listChangedFiles(refused, context, { number: 7, head: { sha: head } })), GIT_LIST);
});

test('listChangedFiles reads the PR from git when GitHub returns its 3,000-file cap', async () => {
  const { dir, head } = mergeRepo();
  const capped = { rest: { pulls: { listFiles: async ({ page }) => ({ data: Array.from({ length: 100 }, (_, i) => ({ filename: `f${page}-${i}`, status: 'added' })) }) } } };
  assert.deepEqual(await inDir(dir, () => listChangedFiles(capped, context, { number: 7, head: { sha: head } })), GIT_LIST);
});

/** A real Octokit whose fetch serves `pages` of files and answers HTTP 409 from page `failAt` on. */
function octokitFailingAt(pages, failAt) {
  const fetch = async (url) => {
    const page = Number(new URL(url).searchParams.get('page') || 1);
    if (page >= failAt) return new Response(JSON.stringify({ message: 'Conflict' }), { status: 409, headers: { 'content-type': 'application/json' } });
    const headers = { 'content-type': 'application/json', link: `<https://api.github.com/repos/fixture/fixture/pulls/7/files?per_page=100&page=${page + 1}>; rel="next"` };
    return new Response(JSON.stringify(pages[page - 1]), { status: 200, headers });
  };
  return getOctokit('test-token', { request: { fetch } });
}

test('an HTTP 409 on any page is a failed listing, read from git, not an empty or partial list', async () => {
  const { dir, head } = mergeRepo();
  const first = Array.from({ length: 100 }, (_, i) => ({ filename: `scripts/s${i}.js`, status: 'modified' }));
  for (const failAt of [1, 2]) {
    const files = await inDir(dir, () => listChangedFiles(octokitFailingAt([first], failAt), context, { number: 7, head: { sha: head } }));
    assert.deepEqual(files, GIT_LIST, `409 on page ${failAt}`);
  }
});

test('the git listing includes a submodule change even when .gitmodules says ignore = all', async () => {
  const { dir, head } = mergeRepo();
  const run = (...args) => execFileSync('git', args, { cwd: dir, encoding: 'utf8' });
  const commit = run('rev-parse', 'HEAD').trim();
  require('node:fs').writeFileSync(require('node:path').join(dir, '.gitmodules'), '[submodule "vendor"]\n\tpath = vendor\n\turl = ./vendor\n\tignore = all\n');
  run('add', '.gitmodules');
  run('update-index', '--add', '--cacheinfo', `160000,${commit},vendor`);
  run('commit', '-q', '-m', 'base: a submodule');
  run('checkout', '-q', '-b', 'pr2');
  run('update-index', '--cacheinfo', `160000,${head},vendor`);
  run('commit', '-q', '-m', 'pr: move the submodule');
  const prHead = run('rev-parse', 'HEAD').trim();
  run('checkout', '-q', 'main');
  run('commit', '-q', '--allow-empty', '-m', 'base moves');
  run('merge', '-q', '--no-ff', '-m', 'merge', 'pr2');
  const files = await inDir(dir, () => listChangedFiles(refused, context, { number: 8, head: { sha: prHead } }));
  assert.deepEqual(files, [{ filename: 'vendor', status: 'modified' }]);
});

test('listChangedFiles refuses a checkout that is not this PR\'s merge commit', async () => {
  const { dir } = mergeRepo();
  await assert.rejects(inDir(dir, () => listChangedFiles(refused, context, { number: 7, head: { sha: '0'.repeat(40) } })),
    /too long to generate.*not this PR's merge commit/s);
  await assert.rejects(inDir(dir, async () => {
    execFileSync('git', ['checkout', '-q', 'HEAD^1']);
    return listChangedFiles(refused, context, { number: 7, head: { sha: '0'.repeat(40) } });
  }), /not this PR's merge commit \(parents: [0-9a-f]{40};/);
});

test('listChangedFiles names both failures when git cannot read the PR either', async () => {
  const fsn = require('node:fs');
  const empty = fsn.mkdtempSync(require('node:path').join(os.tmpdir(), 'csc-nogit-'));
  await assert.rejects(inDir(empty, () => listChangedFiles(refused, context, { number: 7, head: { sha: 'a'.repeat(40) } })),
    /too long to generate.*git could not either.*cannot read the checked-out commit/s);
});

test('baseJson reads a file as it stood on the PR\'s merge base', async () => {
  const { dir, head } = mergeRepo();
  const rows = await inDir(dir, () => baseJson({ head: { sha: head } }, 'contributions/states/states.json'));
  assert.deepEqual(rows.map((r) => r.id), [1, 2]);
});

test('region and subregion files receive their own schema checks', () => {
  assert.equal(getEntityType('contributions/regions/regions.json'), 'regions');
  assert.equal(getEntityType('contributions/subregions/subregions.json'), 'subregions');
  assert.ok(validateRecord({ name: '' }, 'regions', 0).errors.length);
  assert.ok(validateRecord({ name: 'Northern Africa' }, 'subregions', 0).errors.length);
  assert.ok(validateRecord({ name: 'Northern Africa', region_id: 0 }, 'subregions', 0).errors.length);
  assert.deepEqual(validateRecord({ name: 'Northern Africa', region_id: 1 }, 'subregions', 0).errors, []);
});

test('a maintainer-assigned city ID needs no timestamps, malformed or partial metadata still warns', () => {
  const row = city({ state_id: null, state_code: null, id: 123 });
  assert.deepEqual(validateRecord(row, 'cities', 0), { errors: [], warnings: [] });
  for (const extra of [{ id: 0 }, { id: '123' }, { flag: 1 }]) {
    assert.match(validateRecord({ ...row, ...extra }, 'cities', 0).warnings.join(' '), /partial auto-managed/);
  }
});

test('regional Wikidata IDs follow the QID rule and assigned IDs need no fabricated metadata', () => {
  for (const entity of ['regions', 'subregions', 'states', 'countries']) {
    const row = { id: 1, name: 'Example', wikiDataId: 'Q123' };
    if (entity === 'subregions') row.region_id = 1;
    if (entity === 'states') Object.assign(row, { country_id: 1, country_code: 'XX' });
    assert.deepEqual(validateRecord(row, entity, 0), { errors: [], warnings: [] });
    assert.match(validateRecord({ ...row, wikiDataId: '123' }, entity, 0).warnings.join(' '), /wikiDataId/);
  }
});
