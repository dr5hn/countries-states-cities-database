/**
 * Shared utility functions for CSC automation scripts.
 * Used across all validation and analysis scripts.
 */

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

// Preserve existing IDs. MySQL can assign IDs to new records during import.
const AUTO_MANAGED_FIELDS = ['id', 'created_at', 'updated_at', 'flag'];

// Schema definitions derived from schema.sql
// Reference year of `population` (census or official estimate); no future years.
const POPULATION_YEAR = { type: 'integer', jsonNumber: true, min: 1800, max: new Date().getFullYear() };

const SCHEMA = {
  regions: {
    required: ['name'],
    optional: ['translations', 'wikiDataId'],
    rules: {
      name: { type: 'string', maxLength: 100, nonEmpty: true },
      wikiDataId: { type: 'string', pattern: /^Q\d+$/ },
    },
  },
  subregions: {
    required: ['name', 'region_id'],
    optional: ['translations', 'wikiDataId'],
    rules: {
      name: { type: 'string', maxLength: 100, nonEmpty: true },
      region_id: { type: 'integer', positive: true, jsonNumber: true },
      wikiDataId: { type: 'string', pattern: /^Q\d+$/ },
    },
  },
  cities: {
    required: ['name', 'state_id', 'state_code', 'country_id', 'country_code', 'latitude', 'longitude'],
    // v5: a city of a country with no states (e.g. Western Sahara) has state_id and state_code both null.
    // Both keys stay required; the pair is either fully set or fully null (checked in validateRecord).
    nullablePairs: [['state_id', 'state_code']],
    optional: ['county_id', 'state_name', 'country_name', 'wikiDataId', 'timezone', 'native', 'type', 'type_local', 'level', 'parent_id', 'population', 'population_year', 'translations'],
    rules: {
      name: { type: 'string', maxLength: 255, nonEmpty: true },
      county_id: { type: 'integer', positive: true },
      state_id: { type: 'integer', positive: true, jsonNumber: true },   // a JSON number: "1", true or [1] are refused
      state_code: { type: 'string', maxLength: 255, nonEmpty: true },
      country_id: { type: 'integer', positive: true },
      country_code: { type: 'string', exactLength: 2 },
      latitude: { type: 'coordinate', min: -90, max: 90 },
      longitude: { type: 'coordinate', min: -180, max: 180 },
      wikiDataId: { type: 'string', pattern: /^Q\d+$/ },
      type_local: { type: 'string', maxLength: 191 },
      population_year: POPULATION_YEAR,
    },
  },
  states: {
    required: ['name', 'country_id', 'country_code'],
    optional: ['fips_code', 'iso2', 'iso3166_2', 'type', 'type_local', 'level', 'parent_id', 'native', 'latitude', 'longitude', 'timezone', 'translations', 'population', 'population_year', 'country_name', 'state_code', 'wikiDataId'],
    rules: {
      name: { type: 'string', maxLength: 255, nonEmpty: true },
      country_id: { type: 'integer', positive: true },
      country_code: { type: 'string', exactLength: 2 },
      iso2: { type: 'string', maxLength: 255 },
      type: { type: 'string', maxLength: 191 },
      type_local: { type: 'string', maxLength: 191 },
      latitude: { type: 'coordinate', min: -90, max: 90 },
      longitude: { type: 'coordinate', min: -180, max: 180 },
      population_year: POPULATION_YEAR,
      wikiDataId: { type: 'string', pattern: /^Q\d+$/ },
    },
  },
  countries: {
    required: ['name'],
    optional: [
      'iso3', 'numeric_code', 'iso2', 'phonecode', 'capital', 'currency',
      'currency_name', 'currency_symbol', 'tld', 'native', 'population', 'gdp', 'region',
      'region_id', 'subregion', 'subregion_id', 'nationality', 'area_sq_km', 'postal_code_format',
      'postal_code_regex', 'timezones', 'translations', 'latitude', 'longitude', 'emoji', 'emojiU', 'wikiDataId',
    ],
    rules: {
      name: { type: 'string', maxLength: 100, nonEmpty: true },
      iso2: { type: 'string', exactLength: 2 },
      iso3: { type: 'string', exactLength: 3 },
      numeric_code: { type: 'string', exactLength: 3 },
      latitude: { type: 'coordinate', min: -90, max: 90 },
      longitude: { type: 'coordinate', min: -180, max: 180 },
      wikiDataId: { type: 'string', pattern: /^Q\d+$/ },
    },
  },
  postcodes: {
    required: ['code', 'country_id', 'country_code'],
    optional: [
      'state_id', 'state_code', 'city_id', 'locality_name', 'type',
      'latitude', 'longitude', 'source', 'wikiDataId',
    ],
    rules: {
      code: { type: 'string', maxLength: 20, nonEmpty: true },
      country_id: { type: 'integer', positive: true },
      country_code: { type: 'string', exactLength: 2 },
      state_id: { type: 'integer', positive: true },
      state_code: { type: 'string', maxLength: 255 },
      city_id: { type: 'integer', positive: true },
      locality_name: { type: 'string', maxLength: 255 },
      type: { type: 'string', maxLength: 32 },
      latitude: { type: 'coordinate', min: -90, max: 90 },
      longitude: { type: 'coordinate', min: -180, max: 180 },
      source: { type: 'string', maxLength: 64 },
      wikiDataId: { type: 'string', pattern: /^Q\d+$/ },
    },
  },
  counties: {
    required: ['name', 'state_id', 'state_code', 'country_id', 'country_code', 'latitude', 'longitude'],
    // v5 (decision B6): a county of several regions has state_id and state_code both null and lists them in states
    nullablePairs: [['state_id', 'state_code']],
    optional: [
      'type', 'type_local', 'native', 'level', 'parent_id', 'population', 'population_year', 'timezone',
      'translations', 'state_name', 'country_name', 'wikiDataId', 'states',
    ],
    rules: {
      name: { type: 'string', maxLength: 255, nonEmpty: true },
      state_id: { type: 'integer', positive: true },
      state_code: { type: 'string', maxLength: 255, nonEmpty: true },
      country_id: { type: 'integer', positive: true },
      country_code: { type: 'string', exactLength: 2 },
      type: { type: 'string', maxLength: 191 },
      type_local: { type: 'string', maxLength: 191 },
      latitude: { type: 'coordinate', min: -90, max: 90 },
      longitude: { type: 'coordinate', min: -180, max: 180 },
      population_year: POPULATION_YEAR,
      wikiDataId: { type: 'string', pattern: /^Q\d+$/ },
    },
  },
};

/**
 * Determine entity type from file path.
 * @param {string} filePath - Path to the changed file
 * @returns {string|null} - Recognized entity type or null
 */
function getEntityType(filePath) {
  const normalized = filePath.toLowerCase();
  if (normalized.startsWith('contributions/subregions/')) return 'subregions';
  if (normalized.startsWith('contributions/regions/')) return 'regions';
  if (normalized.includes('postcodes')) return 'postcodes';
  if (normalized.includes('counties')) return 'counties';
  if (normalized.includes('cities')) return 'cities';
  if (normalized.includes('states')) return 'states';
  if (normalized.includes('countries')) return 'countries';
  return null;
}

/**
 * Parse JSON file safely with error reporting.
 * @param {string} filePath - Path to the JSON file
 * @returns {{ data: any, error: string|null }}
 */
function parseJsonFile(filePath) {
  try {
    const content = fs.readFileSync(filePath, 'utf8');
    // Check for BOM
    const cleanContent = content.replace(/^\uFEFF/, '');
    const data = JSON.parse(cleanContent);
    return { data, error: null };
  } catch (err) {
    return { data: null, error: `Invalid JSON: ${err.message}` };
  }
}

/** Canonical postcode form used by indexed API lookups. */
function normalizePostcodeCode(code) {
  return code.trim().replace(/\s+/g, ' ').toUpperCase();
}

/**
 * Validate a single field value against its schema rule.
 * @param {string} fieldName - Name of the field
 * @param {any} value - Value to validate
 * @param {object} rule - Validation rule from SCHEMA
 * @returns {string|null} - Error message or null if valid
 */
function validateField(fieldName, value, rule) {
  if (!rule) return null;

  if (rule.type === 'string') {
    if (typeof value !== 'string') return `"${fieldName}" must be a string, got ${typeof value}`;
    if (rule.nonEmpty && value.trim().length === 0) return `"${fieldName}" must not be empty`;
    if (rule.exactLength && value.length !== rule.exactLength) {
      return `"${fieldName}" must be exactly ${rule.exactLength} characters, got ${value.length} ("${value}")`;
    }
    if (rule.maxLength && value.length > rule.maxLength) {
      return `"${fieldName}" exceeds max length of ${rule.maxLength} characters`;
    }
    if (rule.pattern && !rule.pattern.test(value)) {
      return `"${fieldName}" format is invalid ("${value}")`;
    }
  }

  if (rule.type === 'integer') {
    // jsonNumber: the value must be a JSON number; Number([2022]) would otherwise pass as 2022.
    if (rule.jsonNumber && typeof value !== 'number') return `"${fieldName}" must be a number, got ${JSON.stringify(value)}`;
    const num = Number(value);
    if (!Number.isInteger(num)) return `"${fieldName}" must be an integer, got "${value}"`;
    if (rule.positive && num <= 0) return `"${fieldName}" must be positive, got ${num}`;
    if ((rule.min !== undefined && num < rule.min) || (rule.max !== undefined && num > rule.max)) {
      return `"${fieldName}" must be between ${rule.min} and ${rule.max}, got ${num}`;
    }
  }

  if (rule.type === 'coordinate') {
    const num = parseFloat(value);
    if (isNaN(num)) return `"${fieldName}" must be a number, got "${value}"`;
    if (num < rule.min || num > rule.max) {
      return `"${fieldName}" must be between ${rule.min} and ${rule.max}, got ${num}`;
    }
  }

  return null;
}

/**
 * Validate a single record against its entity schema.
 * @param {object} record - The data record to validate
 * @param {string} entityType - 'cities', 'states', or 'countries'
 * @param {number} index - Record index for error reporting
 * @returns {{ errors: string[], warnings: string[] }}
 */
function validateRecord(record, entityType, index) {
  const schema = SCHEMA[entityType];
  if (!schema) return { errors: [`Unknown entity type: ${entityType}`], warnings: [] };

  const errors = [];
  const warnings = [];
  const label = record.name || record.code;
  const prefix = `Record ${index + 1}${label ? ` ("${label}")` : ''}`;

  // Maintainers assign IDs before the ledger check. Child counties also need
  // explicit IDs. Neither needs invented timestamps or flags.
  const autoPresent = AUTO_MANAGED_FIELDS.filter((f) => f in record);
  const idOnly = autoPresent.length === 1 && autoPresent[0] === 'id' &&
    ['cities', 'counties', 'states', 'countries', 'regions', 'subregions'].includes(entityType) &&
    Number.isSafeInteger(record.id) && record.id > 0;
  if (!idOnly && autoPresent.length > 0 && autoPresent.length < AUTO_MANAGED_FIELDS.length) {
    const missing = AUTO_MANAGED_FIELDS.filter((f) => !(f in record));
    warnings.push(
      `${prefix}: partial auto-managed fields (has ${autoPresent.join(', ')}; missing ${missing.join(', ')}) — omit all of them on new records`
    );
  }

  // A nullable pair (cities' state_id/state_code) must be fully set or fully null; both keys stay required
  const nullPaired = new Set();
  for (const pair of schema.nullablePairs || []) {
    const isNull = pair.map((f) => f in record && record[f] === null);
    if (isNull.every(Boolean)) {
      pair.forEach((f) => nullPaired.add(f));
    } else if (isNull.some(Boolean)) {
      errors.push(`${prefix}: ${pair.join(' and ')} must both be set or both be null`);
      pair.filter((f, i) => isNull[i]).forEach((f) => nullPaired.add(f));
    }
  }

  // Check required fields
  for (const field of schema.required) {
    if (nullPaired.has(field)) continue;
    if (!(field in record) || record[field] === null || record[field] === undefined) {
      errors.push(`${prefix}: missing required field "${field}"`);
    } else {
      const rule = schema.rules[field];
      if (rule) {
        const fieldError = validateField(field, record[field], rule);
        if (fieldError) errors.push(`${prefix}: ${fieldError}`);
      }
    }
  }

  // Validate optional fields that are present
  for (const field of schema.optional) {
    if (field in record && record[field] !== null && record[field] !== undefined) {
      const rule = schema.rules[field];
      if (rule) {
        const fieldError = validateField(field, record[field], rule);
        if (fieldError) warnings.push(`${prefix}: ${fieldError}`);
      }
    }
  }

  // Check for unknown fields
  const allKnown = [...schema.required, ...schema.optional, ...AUTO_MANAGED_FIELDS];
  for (const field of Object.keys(record)) {
    if (!allKnown.includes(field)) {
      warnings.push(`${prefix}: unknown field "${field}"`);
    }
  }

  if (entityType === 'counties') errors.push(...countyRegionErrors(record, prefix));

  if (
    entityType === 'postcodes' &&
    typeof record.code === 'string' &&
    record.code !== normalizePostcodeCode(record.code)
  ) {
    errors.push(
      `${prefix}: "code" must be uppercase with no outer or repeated whitespace ` +
      `(expected "${normalizePostcodeCode(record.code)}")`
    );
  }

  return { errors, warnings };
}

/**
 * Errors for a county's regions (v5, decision B6): with no state (both keys null) it lists two or more distinct
 * {state_id, state_code} regions in states; with a state it lists none. A half pair is reported by validateRecord.
 */
function countyRegionErrors(record, prefix) {
  const listed = record.states;
  if (record.state_id === null && record.state_code === null) {
    const several = `${prefix}: a county with no state lists two or more distinct regions in states`;
    // the regions are county_states rows keyed by the county's id, so the id must be given (the importer refuses too)
    const id = Number.isInteger(record.id) && record.id > 0 ? [] : [`${prefix}: a county of several regions needs an explicit positive integer id`];
    if (!Array.isArray(listed)) return [...id, several];
    const shapeOk = (r) => r !== null && typeof r === 'object' && !Array.isArray(r) &&
      Object.keys(r).sort().join(',') === 'state_code,state_id' && Number.isInteger(r.state_id) && r.state_id > 0 &&
      typeof r.state_code === 'string' && r.state_code.trim() !== '';
    if (!listed.every(shapeOk)) {
      return [...id, `${prefix}: each region in states needs a positive integer state_id and a non-empty state_code, nothing else`];
    }
    return listed.length >= 2 && new Set(listed.map((r) => r.state_id)).size === listed.length ? id : [...id, several];
  }
  return listed == null ? [] : [`${prefix}: a county with a state cannot also list states (states is for a county of several regions)`];
}

/**
 * The whole shape of one county record (v5, decision B6), for checks that see a county without validateRecord (the
 * cross-reference scans unchanged county files too): both state keys present, set or null together, then the
 * region rules of countyRegionErrors.
 */
function countyShapeErrors(record, prefix) {
  if (!('state_id' in record) || !('state_code' in record)) {
    return [`${prefix}: state_id and state_code are required (both null only for a county of several regions)`];
  }
  if ((record.state_id === null) !== (record.state_code === null)) {
    return [`${prefix}: state_id and state_code must both be set or both be null`];
  }
  return countyRegionErrors(record, prefix);
}

/**
 * Calculate Haversine distance between two coordinates in km.
 * @param {number} lat1 - Latitude of point 1
 * @param {number} lon1 - Longitude of point 1
 * @param {number} lat2 - Latitude of point 2
 * @param {number} lon2 - Longitude of point 2
 * @returns {number} - Distance in kilometres
 */
function haversineDistance(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Is a coordinate inside a country's bounds (with a buffer in degrees)?
 * `bounds` is one box {minLat, maxLat, minLon, maxLon} or an array of boxes (a country with remote
 * territories, e.g. the US with Hawaii). A box whose minLon is greater than its maxLon crosses the
 * 180° meridian (e.g. Russia, Fiji). The buffer wraps across 180° too, and a buffered box 360° or
 * more wide covers every longitude.
 * @param {number} lat - Latitude
 * @param {number} lon - Longitude
 * @param {object|object[]} bounds - Box or boxes
 * @param {number} buffer - Tolerance in degrees
 * @returns {boolean} - True when inside at least one box
 */
function isWithinBounds(lat, lon, bounds, buffer = 0) {
  const boxes = Array.isArray(bounds) ? bounds : [bounds];
  return boxes.some(({ minLat, maxLat, minLon, maxLon }) => {
    if (lat < minLat - buffer || lat > maxLat + buffer) return false;
    // Width of the buffered box, measured east from its buffered west edge; >= 360 covers every longitude.
    const width = (minLon <= maxLon ? maxLon - minLon : maxLon - minLon + 360) + 2 * buffer;
    const east = (((lon - (minLon - buffer)) % 360) + 360) % 360; // degrees east of that edge, 0..360
    return east <= width;
  });
}

/**
 * Calculate Levenshtein distance between two strings.
 * @param {string} a - First string
 * @param {string} b - Second string
 * @returns {number} - Edit distance
 */
function levenshteinDistance(a, b) {
  const matrix = [];
  const aLower = a.toLowerCase();
  const bLower = b.toLowerCase();

  for (let i = 0; i <= bLower.length; i++) matrix[i] = [i];
  for (let j = 0; j <= aLower.length; j++) matrix[0][j] = j;

  for (let i = 1; i <= bLower.length; i++) {
    for (let j = 1; j <= aLower.length; j++) {
      if (bLower.charAt(i - 1) === aLower.charAt(j - 1)) {
        matrix[i][j] = matrix[i - 1][j - 1];
      } else {
        matrix[i][j] = Math.min(
          matrix[i - 1][j - 1] + 1,
          matrix[i][j - 1] + 1,
          matrix[i - 1][j] + 1
        );
      }
    }
  }

  return matrix[bLower.length][aLower.length];
}

/**
 * Load a JSON data file from the repository.
 * Tries multiple common paths.
 * @param {string} entityType - 'cities', 'states', or 'countries'
 * @returns {Array|null}
 */
function loadRepoData(entityType) {
  const possiblePaths = [
    path.join(process.cwd(), 'contributions', entityType, `${entityType}.json`),
    path.join(process.cwd(), `json`, `${entityType}.json`),
    path.join(process.cwd(), `${entityType}.json`),
    path.join(process.cwd(), `data`, `${entityType}.json`),
  ];

  for (const p of possiblePaths) {
    if (fs.existsSync(p)) {
      try {
        return JSON.parse(fs.readFileSync(p, 'utf8'));
      } catch {
        continue;
      }
    }
  }

  return null;
}

/**
 * Format a validation report as a GitHub markdown comment.
 * @param {object} results - Validation results object
 * @returns {string} - Formatted markdown
 */
function formatReport(results) {
  const {
    prFormat = {},
    schemaValidation = {},
    crossReference = {},
    coordinateBounds = {},
    duplicateCheck = {},
    sourceUrls = {},
    labels = [],
    summary = {},
  } = results;

  let report = '## CSC Validation Report\n\n';

  // PR Format
  if (Object.keys(prFormat).length > 0) {
    report += '### PR Format\n';
    for (const [check, result] of Object.entries(prFormat)) {
      const icon = result.pass ? ':white_check_mark:' : ':x:';
      report += `- ${icon} ${result.label}\n`;
    }
    report += '\n';
  }

  // Labels
  if (labels.length > 0) {
    report += `### Labels Applied\n`;
    report += labels.map((l) => `\`${l}\``).join(', ') + '\n\n';
  }

  // Schema Validation
  if (schemaValidation.errors?.length > 0 || schemaValidation.warnings?.length > 0) {
    const errorCount = schemaValidation.errors?.length || 0;
    const warnCount = schemaValidation.warnings?.length || 0;
    report += `### Schema Validation (${errorCount} errors, ${warnCount} warnings)\n`;

    if (schemaValidation.errors?.length > 0) {
      report += '\n**Errors (blocking):**\n';
      for (const err of schemaValidation.errors.slice(0, 20)) {
        report += `- :x: ${err}\n`;
      }
      if (schemaValidation.errors.length > 20) {
        report += `- ... and ${schemaValidation.errors.length - 20} more errors\n`;
      }
    }

    if (schemaValidation.warnings?.length > 0) {
      report += '\n**Warnings:**\n';
      for (const warn of schemaValidation.warnings.slice(0, 10)) {
        report += `- :warning: ${warn}\n`;
      }
      if (schemaValidation.warnings.length > 10) {
        report += `- ... and ${schemaValidation.warnings.length - 10} more warnings\n`;
      }
    }
    report += '\n';
  } else if (schemaValidation.recordCount > 0) {
    report += `### Schema Validation\n`;
    report += `:white_check_mark: All ${schemaValidation.recordCount} records passed validation\n\n`;
  }

  // Cross-Reference
  if (crossReference.errors?.length > 0 || crossReference.valid > 0) {
    report += '### Cross-Reference Validation\n';
    if (crossReference.valid > 0) {
      report += `:white_check_mark: ${crossReference.valid} references verified\n`;
    }
    if (crossReference.errors?.length > 0) {
      for (const err of crossReference.errors.slice(0, 10)) {
        report += `- :x: ${err}\n`;
      }
    }
    report += '\n';
  }

  // Coordinate Bounds
  if (coordinateBounds.warnings?.length > 0) {
    report += '### Geo-Bounds Check\n';
    for (const warn of coordinateBounds.warnings.slice(0, 10)) {
      report += `- :warning: ${warn}\n`;
    }
    report += '\n';
  } else if (coordinateBounds.checked > 0) {
    report += `### Geo-Bounds Check\n`;
    report += `:white_check_mark: All ${coordinateBounds.checked} coordinates within expected country bounds\n\n`;
  }

  // Duplicate Check
  if (duplicateCheck.warnings?.length > 0) {
    report += '### Duplicate Detection\n';
    for (const warn of duplicateCheck.warnings.slice(0, 10)) {
      report += `- :warning: ${warn}\n`;
    }
    report += '\n';
  } else if (duplicateCheck.checked > 0) {
    report += `### Duplicate Detection\n`;
    report += `:white_check_mark: No duplicates found among ${duplicateCheck.checked} records\n\n`;
  }

  // Source URLs
  if (sourceUrls.errors?.length > 0 || sourceUrls.valid > 0) {
    report += '### Source URL Verification\n';
    if (sourceUrls.valid > 0) {
      report += `:white_check_mark: ${sourceUrls.valid} source URL(s) accessible\n`;
    }
    if (sourceUrls.errors?.length > 0) {
      for (const err of sourceUrls.errors) {
        report += `- :warning: ${err}\n`;
      }
    }
    report += '\n';
  }

  // Summary
  report += '---\n';
  const totalErrors = summary.errors || 0;
  const totalWarnings = summary.warnings || 0;

  if (totalErrors === 0 && totalWarnings === 0) {
    report += ':white_check_mark: **All checks passed** | Status: Ready for review\n';
  } else if (totalErrors === 0) {
    report += `:white_check_mark: **0 errors, ${totalWarnings} warning(s)** | Status: Ready for review (with warnings)\n`;
  } else {
    report += `:x: **${totalErrors} error(s), ${totalWarnings} warning(s)** | Status: Changes required\n`;
  }

  return report;
}

const GIT_STATUS = { A: 'added', M: 'modified', D: 'removed', T: 'modified' };
const GIT_BUFFER = 256 * 1024 * 1024;   // the name list of a large PR, and a full states or countries file
const API_FILE_CAP = 3000;              // GitHub lists at most 3,000 files of a pull request

/** Run git in the working directory and return its stdout. */
function git(args) {
  return execFileSync('git', args, { encoding: 'utf8', maxBuffer: GIT_BUFFER, stdio: ['ignore', 'pipe', 'pipe'] });
}

/**
 * The parents [base, head] of the checked-out commit, verified to be this pull request's merge commit (the workflow
 * checks out refs/pull/N/merge with fetch-depth: 2). Throws when HEAD is anything else, so a listing or comparison
 * never silently uses some other commit.
 */
function mergeParents(pr) {
  const headSha = pr && pr.head && pr.head.sha;
  let parents = [];
  try {
    parents = git(['rev-list', '--parents', '-n', '1', 'HEAD']).trim().split(/\s+/).slice(1);
  } catch (err) {
    throw new Error(`cannot read the checked-out commit (${err.message.split('\n')[0]})`);
  }
  if (parents.length !== 2 || !headSha || parents[1] !== headSha) {
    throw new Error(`HEAD is not this PR's merge commit (parents: ${parents.join(', ') || 'none'}; PR head: ${headSha || 'unknown'}); `
      + 'check out the pull_request merge ref with fetch-depth: 2');
  }
  return parents;
}

/**
 * Files a pull request changes, as [{filename, status, previous_filename?}] objects. Reads every page of the GitHub
 * API itself, 100 files at a time (Octokit's paginator treats HTTP 409 as an empty page, which would pass a failed
 * listing off as a short one). GitHub refuses to list the files of a very large diff ("this diff is taking too long to generate"), as with a
 * full-country postcode rebuild, and lists at most 3,000 files; in either case, or on any other API failure, the
 * list is read from git instead: what merging the PR changes, HEAD^1..HEAD of its verified merge commit. That is the
 * data that would land, which is what the validators check (for a branch that repeats edits already on the base it
 * can list fewer files than GitHub's three-dot view). Throws, naming both causes, when git cannot read it either.
 */
async function listChangedFiles(octokit, context, pr) {
  let reason;
  try {
    const files = [];
    for (let page = 1; files.length < API_FILE_CAP; page++) {
      const { data } = await octokit.rest.pulls.listFiles({
        owner: context.repo.owner,
        repo: context.repo.repo,
        pull_number: pr.number,
        per_page: 100,
        page,
      });
      files.push(...data);
      if (data.length < 100) return files;
    }
    reason = `GitHub lists at most ${API_FILE_CAP} files of a PR and returned ${files.length}`;
  } catch (apiError) {
    reason = `GitHub could not list the PR's files (${apiError.message})`;
  }
  let out;
  try {
    const [base] = mergeParents(pr);
    out = git(['diff', '--name-status', '--no-renames', '--ignore-submodules=none', '-z', base, 'HEAD']);
  } catch (gitError) {
    throw new Error(`${reason}, and git could not either (${gitError.message.split('\n')[0]})`);
  }
  console.warn(`${reason}; read what the merge changes from git instead.`);
  const parts = out.split('\0').filter(Boolean);
  const files = [];
  for (let i = 0; i + 1 < parts.length; i += 2) {
    files.push({ filename: parts[i + 1], status: GIT_STATUS[parts[i][0]] || 'modified' });
  }
  return files;
}

/** A JSON file as it stood on the PR's merge base (the merge commit's first parent), parsed. Throws when unreadable. */
function baseJson(pr, filePath) {
  const [base] = mergeParents(pr);
  return JSON.parse(git(['show', `${base}:${filePath}`]));
}

module.exports = {
  countyShapeErrors,
  listChangedFiles,
  baseJson,
  AUTO_MANAGED_FIELDS,
  SCHEMA,
  getEntityType,
  parseJsonFile,
  normalizePostcodeCode,
  validateField,
  validateRecord,
  haversineDistance,
  isWithinBounds,
  levenshteinDistance,
  loadRepoData,
  formatReport,
};
