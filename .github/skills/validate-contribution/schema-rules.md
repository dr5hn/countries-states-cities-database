# Schema references

Use the [validator](../../scripts/utils.js) for required fields, types and warnings, the [cross-reference checks](../../scripts/validate-cross-reference.js) for relationships and [MySQL schema](../../../bin/db/schema.sql) for storage constraints. See [contribution examples](../../../contributions/README.md) for new records.

Preserve existing IDs and metadata. Contributors omit IDs on new cities, states and countries. Maintainers assign them before merge. Do not invent timestamps. Child counties can require explicit IDs. A city in a country without states must carry both state keys with null values.
