# Common Contribution Fixes

## Fix 1. Preserve record identity

Compare with the base before editing. Never strip existing IDs or metadata. Omit generated fields when drafting new city records. Keep maintainer-assigned IDs and check parent references.

## Fix 2: Wrong Country Code Length

**Problem:** `country_code` is not exactly 2 characters.

**Fix:** Look up the correct ISO 3166-1 alpha-2 code from `countries.json`.

Common mistakes:
- Using ISO3 code (e.g., "USA" instead of "US")
- Using numeric code (e.g., "840" instead of "US")
- Lowercase (e.g., "us" instead of "US")

## Fix 3: Swapped Latitude/Longitude

**Problem:** Latitude value is outside -90 to 90 range.

**Detection:** If latitude is between -180 and 180 but outside -90 to 90, the values may be swapped.

**Fix:** Swap the latitude and longitude values, then verify the resulting coordinates.

## Fix 4: Mismatched Foreign Keys

**Problem:** `country_code` does not match the ISO2 of the referenced `country_id`.

**Fix:**
1. Look up `country_id` in `countries.json`
2. Find the `iso2` field
3. Replace `country_code` with the correct ISO2 value

## Fix 5: State Belongs to Wrong Country

**Problem:** `state_id` references a state in a different country than `country_id`.

**Fix:** This usually indicates either the wrong `state_id` or wrong `country_id`. Check:
1. Search `states.json` for the state by name in the correct country
2. If found, update `state_id` to the correct value
3. If not found, leave a comment asking the contributor

## Fix 6: Invalid JSON Syntax

**Problem:** JSON file has syntax errors (trailing commas, missing quotes, etc.)

**Fix:** Correct the JSON syntax while preserving the data. Common issues:
- Trailing commas after last array/object element
- Missing closing brackets
- Unescaped special characters in names
- BOM character at start of file

## Fix 7: Missing Required Fields

**Problem:** Required fields are missing from a record.

**Fix by entity type:**

Cities - can auto-fix:
- `country_name`: Look up from `countries.json` by `country_id`
- `state_name`: Look up from `states.json` by `state_id`

Cities - CANNOT auto-fix (ask contributor):
- `name`: Cannot guess city names
- `latitude`/`longitude`: Cannot guess coordinates
- `state_id`/`country_id`: Cannot determine without context

## Fix 8: Coordinate Precision

**Problem:** Coordinates have insufficient precision (e.g., whole numbers).

**Detection:** Latitude or longitude with fewer than 4 decimal places.

**Fix:** Cannot auto-fix - leave a comment asking for more precise coordinates with a source.
