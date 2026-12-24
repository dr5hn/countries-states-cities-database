---
name: validate-contribution
description: Diagnose a contribution validation failure or check a proposed change before opening a PR.
---

1. Read the validation report for the current commit when available. Inspect the failing file and affected references.
2. Check [schema rules](schema-rules.md) and [contribution examples](../../../contributions/README.md). Preserve existing IDs, timestamps and flags.
3. Check parent records and codes in the source JSON. For countries without states both city state keys must be present and null.
4. Distinguish missing maintainer assignments from contributor errors. Report actionable gaps and avoid duplicating Pullfrog's review.
