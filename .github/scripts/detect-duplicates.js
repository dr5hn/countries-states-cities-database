/**
 * Duplicate Detection (Idea 7)
 * Checks if city/state being added already exists in the database.
 * Uses fuzzy name matching (Levenshtein <= 2) and coordinate proximity (< 5km).
 */

const core = require('@actions/core');
const github = require('@actions/github');
const fs = require('fs');
const path = require('path');
const {
  getEntityType,
  parseJsonFile,
  haversineDistance,
  levenshteinDistance,
  normalizePostcodeCode,
  listChangedFiles,
} = require('./utils');

const NAME_DISTANCE_THRESHOLD = 2;
const COORDINATE_DISTANCE_KM = 5;

/**
 * Build the duplicate-comparison key for a postcode record.
 * Uses state_id/city_id (FKs) rather than the denormalized state_code, and
 * normalizes locality_name so a stray-whitespace/case copy still matches.
 */
function postcodeKey(record) {
  return JSON.stringify([
    normalizePostcodeCode(record.code),
    record.country_code,
    record.state_id ?? '',
    record.city_id ?? '',
    (record.locality_name || '').trim().toLowerCase(),
    record.type || '',
  ]);
}

/** Find exact postcode duplicates in one pass through a country file. */
function findPostcodeDuplicates(records) {
  const seen = new Map();
  const duplicates = [];
  let checked = 0;

  for (let index = 0; index < records.length; index++) {
    const record = records[index];
    if (!record.code) continue;

    checked++;
    const key = postcodeKey(record);
    const existing = seen.get(key);
    if (existing) {
      duplicates.push({ index, record, existing: existing.record });
    } else {
      seen.set(key, { index, record });
    }
  }

  return { checked, duplicates };
}

/** Return true when a comparison points back to the same source record. */
function isSelfComparison(record, existing) {
  return record === existing || (
    record.id != null &&
    existing.id != null &&
    Number(existing.id) === Number(record.id)
  );
}

/** Compare cities within their state, stateless cities within their country and states within their country. */
function comparisonGroup(entity, row) {
  if (entity === 'cities' && row.state_id !== null) return Number(row.state_id);
  if (entity === 'cities' || entity === 'states') return 'country:' + Number(row.country_id);
  if (entity === 'counties') {
    // Names repeat even within a state. Only flag matching administrative scope and location.
    return JSON.stringify([row.country_id, row.state_id, row.states?.map(s => s.state_id).sort(),
      row.parent_id, row.level, row.type, row.type_local, row.name?.trim().toLowerCase(),
      row.latitude, row.longitude, row.wikiDataId]);
  }
  return entity;
}

async function run() {
  const token = process.env.GITHUB_TOKEN;
  const octokit = github.getOctokit(token);
  const { pull_request: pr } = github.context.payload;

  if (!pr) {
    core.setFailed('This script must run on a pull_request event.');
    return;
  }

  // Get changed files
  const files = await listChangedFiles(octokit, github.context, pr);

  const contributionFiles = files.filter(
    (f) =>
      f.filename.startsWith('contributions/') &&
      f.filename.endsWith('.json') &&
      f.status !== 'removed'
  );

  const warnings = [];
  let checked = 0;

  for (const file of contributionFiles) {
    const filePath = file.filename;
    const entityType = getEntityType(filePath);
    const fullPath = path.join(process.cwd(), filePath);

    if (!entityType || !fs.existsSync(fullPath)) continue;

    const { data, error } = parseJsonFile(fullPath);
    if (error || !data) continue;

    const records = Array.isArray(data) ? data : [data];

    if (entityType === 'postcodes') {
      // A code may legitimately repeat for different localities. The complete
      // country file is the validation unit, so index each full comparison key
      // once rather than comparing every row with every other row.
      const result = findPostcodeDuplicates(records);
      checked += result.checked;
      for (const { index, record, existing } of result.duplicates) {
        warnings.push(
          `${filePath}: Record ${index + 1} ("${record.code}") appears to be an exact duplicate ` +
          `of existing "${existing.code}" (id: ${existing.id}) - same code, state, city, locality and type`
        );
      }
      continue;
    }

    const group = record => comparisonGroup(entityType, record);
    const groups = Map.groupBy(records, group);
    const names = new Map(records.map(r => [r, r.name?.toLowerCase()]));
    const latitudes = new Map(records.map(r => [r, parseFloat(r.latitude)]));
    for (let i = 0; i < records.length; i++) {
      const record = records[i];

      if (!record.name) continue;

      checked++;
      const prefix = `Record ${i + 1} ("${record.name}")`;

      for (const existing of groups.get(group(record))) {
        if (!existing.name) continue;

        // Skip the same source object or persisted id. Separate new records
        // still compare with each other even though neither has an id yet.
        if (isSelfComparison(record, existing)) {
          continue;
        }

        const isExactMatch = names.get(record) === names.get(existing);
        // A fuzzy match also needs proximity. One degree of latitude exceeds 110 km.
        if (!isExactMatch && Math.abs(latitudes.get(record) - latitudes.get(existing)) > COORDINATE_DISTANCE_KM / 110) continue;

        // Coordinate proximity check (for cities/states with coords)
        let isCloseProximity = false;
        let distanceKm = null;
        if (
          record.latitude && record.longitude &&
          existing.latitude && existing.longitude
        ) {
          distanceKm = haversineDistance(
            parseFloat(record.latitude),
            parseFloat(record.longitude),
            parseFloat(existing.latitude),
            parseFloat(existing.longitude)
          );
          isCloseProximity = distanceKm < COORDINATE_DISTANCE_KM;
        }

        // Report potential duplicates
        if (isExactMatch && isCloseProximity) {
          warnings.push(
            `${filePath}: ${prefix} appears to be a duplicate of existing "${existing.name}" ` +
            `(id: ${existing.id}, distance: ${distanceKm.toFixed(1)}km)`
          );
        } else if (isExactMatch) {
          // Exact name match but different coordinates
          const distStr = distanceKm !== null ? `, ${distanceKm.toFixed(1)}km apart` : '';
          warnings.push(
            `${filePath}: ${prefix} has the same name as existing "${existing.name}" ` +
            `(id: ${existing.id}${distStr}) - verify this is not a duplicate`
          );
        } else if (isCloseProximity) {
          const nameDist = levenshteinDistance(record.name, existing.name);
          if (nameDist > NAME_DISTANCE_THRESHOLD) continue;
          warnings.push(
            `${filePath}: ${prefix} is similar to existing "${existing.name}" ` +
            `(id: ${existing.id}, name distance: ${nameDist}, ${distanceKm.toFixed(1)}km apart)`
          );
        }
      }
    }
  }

  // Cap the emitted list — it is passed to the report step via an environment
  // variable with a hard size limit, and dense localities can produce
  // thousands of fuzzy-match warnings. Emit the true total separately.
  core.setOutput('warnings', JSON.stringify(warnings.slice(0, 50)));
  core.setOutput('warning_count', warnings.length.toString());
  core.setOutput('checked', checked.toString());

  core.info(`Duplicate check: ${checked} records checked, ${warnings.length} potential duplicates`);
  for (const warn of warnings.slice(0, 50)) core.warning(warn);
}

if (require.main === module) run().catch((err) => core.setFailed(err.message));

module.exports = { comparisonGroup, findPostcodeDuplicates, isSelfComparison, postcodeKey };
