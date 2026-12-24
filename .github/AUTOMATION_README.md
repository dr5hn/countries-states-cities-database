# CSC automation

## Lightweight data checkout

For a country edit, fetch only the current branch and the source files you need. This example includes US cities, states and countries. Use a fresh directory.

```sh
git clone --filter=blob:none --depth=1 --sparse https://github.com/dr5hn/countries-states-cities-database.git csc-edit
cd csc-edit
git sparse-checkout set --no-cone '/contributions/README.md' '/contributions/cities/US.json' '/contributions/states/states.json' '/contributions/countries/countries.json'
```

Use a complete checkout with history for migrations, releases, repository-wide validation and evidence review. A missing path in a sparse checkout does not mean the data is absent upstream.

## Pull requests

- [PR Validator](workflows/pr-validator.yml) checks eligible non-draft PRs touching contributions, validator scripts or its workflow. The validator adds cities for contribution JSON changes, including parent edits, and postcodes for postcode JSON edits. Both sides of renames count. Keep workflow files, the root README and canonical test fixtures in the initial checkout. Read the job summary when a fork cannot receive a comment. The first five eligible links receive concurrent HEAD requests. Use public hostnames and default web ports. Redirects and failed requests are advisory. A successful request does not establish source quality or reuse rights.
- [Format tests](workflows/format-tests.yml) run unit tests and a disposable MySQL round trip. The round trip fetches all contributions and migrations in parallel requests while the build tools and MySQL start. County and state checks use the same country, state and city records that the importer writes. Every checked export must be generated in that run. After JSON finishes, YAML runs alongside the other converters. CSV must finish before PLIST. The YAML city check starts as soon as YAML finishes. The remaining city checks and the county checks run together. Both city groups and the county checks must pass. After a direct update from master, both jobs may reuse a successful full run on this PR if the tested tree and workflow are identical. After any other push, only the round trip may reuse that run, and only if `bin/`, `contributions/`, `migrations/` and the workflow are all unchanged in the merge preview. Those three folders are all it checks out. The Format inputs summary links the original run. Missing evidence, a reused run or any difference means full testing. Test fixtures and exports stay on the runner.
- [Ledger migrations](workflows/ledger-migrations.yml) checks every PR for relevant changes. A shallow tree comparison runs before downloading full history. For relevant changes the runner keeps the entire commit graph and tags, then fetches first-parent contribution data in a batch. The cumulative walk still checks historical events and the merge preview.
- [Pullfrog](workflows/pullfrog.yml) provides the general review. Reuse its current findings. See the [review guide](agent-docs/AI_AGENT_BEST_PRACTICES.md) for evidence checks and unresolved notes.

## Releases and maintenance

- [Export](workflows/export.yml) separates candidate builds from publication. Only an explicit production dispatch on current master with the production variable enabled can publish. Never enter credentials in dispatch fields.
- [Weekly digest](workflows/weekly-digest.yml) opens the root changelog PR. [Merge notifications](workflows/auto-changelog.yml) send Slack updates.
- [Issue assistance](workflows/issue-autoassign.yml), [stale cleanup](workflows/stale-cleanup.yml) and [untrusted content monitoring](workflows/untrusted-content-watch.yml) handle triage. The monitor scans PR descriptions on a schedule.
- Keep [source evidence](fixes-docs/), [license notices](licenses/) and the [NMIG patch](patches/nmig-constraints-race.patch) available. The export workflow applies the patch during PostgreSQL conversion.

## Local validator tests

From the repository root with Node 26, run `(cd .github/scripts && npm ci --omit=dev && npm test)`. The tests supply their own event fixtures. Do not run the live comment or label handlers for a test.

### Updating Country Bounds

Edit `.github/data/country-bounds.json`. A country entry is either one box or, for a country with remote
territories, an array of boxes (the first is the main territory):
```json
"XX": { "minLat": -90, "maxLat": 90, "minLon": -180, "maxLon": 180 },
"ES": [
  { "minLat": 36.0, "maxLat": 43.79, "minLon": -9.3, "maxLon": 4.33 },
  { "minLat": 27.6, "maxLat": 29.5, "minLon": -18.2, "maxLon": -13.3 }
]
```
A box whose `minLon` is greater than its `maxLon` crosses the 180° meridian (Russia, Fiji): longitudes from
`minLon` east to 180 and from -180 east to `maxLon` are inside it; the 0.45° tolerance wraps across 180° too.
Keep remote-territory boxes tight, one per island group: a single box spanning the ocean between territories
also admits the neighbouring countries (one box over all of France's Indian Ocean islands took in Madagascar).
The check is `isWithinBounds()` in `.github/scripts/utils.js`, with unit tests in `utils.test.js`.
