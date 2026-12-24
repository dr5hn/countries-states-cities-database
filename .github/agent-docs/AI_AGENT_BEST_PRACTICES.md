# Evidence and review

## Before changing data

Read the applicable [contribution rules](../../contributions/README.md). Start with the current base and record the exact file, ID and previous value. Check [administrative structure](../../ADMINISTRATIVE_STRUCTURE.md) and [territory rules](../../MULTI_LEVEL_TERRITORIES.md) when scope matters. A shared name or population does not prove identity.

Use an authoritative source covering the correct place, administrative level and year. For a coordinate, distinguish a settlement from the administrative area around it. For a population, confirm which subdivisions the source counts. Record the relevant page or table, retrieval date, attribution and redistribution basis. Keep unresolved cases separate. Never include private paths, cookies or request headers in public evidence.

## Preparing a correction

1. Change only the affected contribution records. Preserve IDs, unrelated metadata, field order and file formatting. Check dependent rows when changing codes, parents or territorial scope.
2. Follow the [ledger rules](../../migrations/README.md) for identity changes, additions and removals. Check reserved IDs before assigning any new ID.
3. For an issue with a fix summary, update the existing summary under [fixes-docs](../fixes-docs/). Include before and after values, evidence and verification. Reference existing receipts instead of copying entire source datasets.
4. Inspect the complete diff. Avoid unrelated formatter churn and generated exports. For isolated database tests see [format-tests.yml](../workflows/format-tests.yml). Import truncates tables and sync rewrites files.

## Reviewing a PR

Use Pullfrog's review for the current commit as the first pass. Read earlier unresolved feedback too. Do not request a second general review or repeat a finding already covered. Investigate specific gaps, disputed claims, failed checks or a requested independent audit. A clean incremental review covers only the changes it reviewed.

Check the latest commit again after a push. Wait for applicable jobs and handle all outstanding threads before merging. Prepare independent evidence during CI and recheck shared files against the latest base before submitting the next batch.
