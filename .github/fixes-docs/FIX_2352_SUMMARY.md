# Nepal urban local levels

This correction reviews the Ministry of Federal Affairs and General Administration's 293 urban local levels: 6 metropolitan cities, 11 sub-metropolitan cities and 276 municipalities. Rural municipalities are excluded.

22 units are bound to existing own-item rows. Missing local category is filled on 22 rows. 190 units receive new rows, using IDs 218000–218189. 81 units remain held with individual reasons in the ledger. All 77 district IDs and all existing names, points, items and populations remain intact. Kathmandu, Lalitpur, Janakpur and Dharan already have separate city rows on the base revision; they receive no duplicate additions.

No accepted Nepal municipal model is present in TYPE_FIELD.md or FIX_1643_SUMMARY.md. This correction uses city / महानगरपालिका for metropolitan cities, city / उपमहानगरपालिका for sub-metropolitan cities, and municipality / नगरपालिका for ordinary municipalities, following the standard distinction between official city categories and basic municipal government. Existing nonempty type values are preserved. Only missing type_local is filled. No unproved level, parent_id or county_id is assigned.

The ministry's contact roster supplies identity, Nepali name and official category only. Cached pages overlap at some pagination boundaries; the review deduplicates by unit and district and retains ministry contact snippets for the missing entries. Every accepted unit is separately bound to its own Wikidata item and its district. New coordinates are copied only from the item's literal unique own Earth P625, formatted to eight decimals, and checked inside the district's original unrepaired polygon. Existing rows keep their points. Items lacking a direct proved district link, unique own point, district containment or municipal identity remain held.

Names use the own English Wikipedia title, retaining a geographical qualifier only where the bare name is already present in the same state; otherwise the English label is used if no English article exists. New translations copy only own-item labels for languages already present in NP.json. New rows use Asia/Kathmandu.

No population is added. The National Population and Housing Census 2021 results portal and its terms page were checked, but requests timed out. No openly licensed own-place count or reuse terms were proved. Ministry categories do not supply populations or points.

Sources: [MoFAGA local-level contacts](https://mofaga.gov.np/local-contact), [Wikidata structured data, CC0](https://www.wikidata.org/wiki/Special:EntityData/Q3037.json), and [Nepal COD-AB district boundaries](https://data.humdata.org/dataset/cod-ab-npl), OCHA FISS, version 01, valid 14 March 2024, CC BY-IGO 3.0. District geometry is retained unchanged for containment checks only. No coordinate is generated from it. The older 75-district geometry is not used for acceptance.

The per-unit decisions and retained source bodies are in [np_cities_v6x.jsonl](ledgers/np_cities_v6x.jsonl) and its [source registry](ledgers/np_cities_v6x.sources.json).


Validation: the schema, coordinate, reference and PR-format checks pass. The release suite passes 86 tests with 0 skipped; the JavaScript suite passes 146 tests with 0 skipped. Duplicate warnings identify five preserved district/municipal pairs. The source URL check reaches the HDX source within ten seconds; the ministry link times out.

The full migration walk from v4.0 fails for the 190 new rows. The current migration schema supports removal, restoration and classification of existing IDs, but has no addition event. It rejects the requested classification record when the ID is added in the same change. There are 212 reviewed events, one for each new or changed row. This migration compatibility failure must be resolved before merging. Data and source hashes pass their independent checks.
