# The `cities.type` field

Every city record carries an optional `type` field describing what kind of
place it is. This page explains where the values come from, what each one
means, and how to filter the dataset down to genuine settlements.

> **Why this exists:** `type` is inherited from the upstream
> [GeoNames](https://www.geonames.org/) feature classification. It mixes two
> different ideas — *what a place is* (`city`, `town`, `village`) and *what
> administrative role it fills* (`adm2`, `county`, `parish`). The same place
> can be tagged either way depending on whether it is also the seat of an
> administrative division. For example, **Dallas** is `adm2` because it is the
> seat of Dallas County, and major Australian cities are `adm1` because they
> are seats of state-level governments. Cleanup of this inconsistency is
> tracked in [#1303](https://github.com/dr5hn/countries-states-cities-database/issues/1303).

## Moving to official categories

Countries are being moved, one at a time, to their official administrative categories
([ADMINISTRATIVE_STRUCTURE.md](ADMINISTRATIVE_STRUCTURE.md)): city `type` becomes a standard English term
(`municipality`, `city`, `town`, `village`, `locality`, `section`), a new `type_local` field keeps the official local
term (commune, Gemeinde, municipio), and units between the state and the municipality (arrondissements, Kreise,
counties) move to the separate `contributions/counties/` dataset. Until a country is moved, its records keep the
values below.

## All values

There are **35 distinct values** across **156,025** city rows. Counts are a
snapshot (2026-05-24) and drift as the data evolves — treat them as
approximate.

| `type` | Count | Settlement? | Meaning |
|---|---:|:---:|---|
| `city` | 96,098 | ✅ | Actual settlements |
| `adm2` | 20,796 | ✅ | 2nd-order admin division — usually a real city that is also a county/district seat (e.g. Dallas) |
| `adm3` | 15,774 | ✅ | Mostly real municipalities/communes (small towns) tagged with their admin role |
| `section` | 5,346 | ✅ | Suburbs and districts of larger cities |
| `county` | 4,409 | ❌ | County-level admin unit — not a settlement |
| `adm4` | 3,909 | ✅ | Similar mix to `adm3` |
| `adm1` | 3,505 | ✅ | 1st-order admin division — usually a state/region seat (e.g. major AU cities) |
| `district` | 2,381 | ✅ | District-level populated place |
| _(null)_ | 1,900 | ⚠️ | No type assigned — see [Records with no type](#records-with-no-type) |
| `regency` | 390 | ❌ | Indonesian *kabupaten* — admin division |
| `prefecture` | 369 | ❌ | Prefecture-level admin division |
| `locality` | 319 | ✅ | Named populated place |
| `capital` | 281 | ✅ | National/regional capital |
| `municipality` | 209 | ⚠️ | Municipality; US territorial units are excluded below, as are the other country exceptions |
| `parish` | 80 | ❌ | Louisiana-style parish (= county) |
| `banner` | 52 | ❌ | Inner Mongolia *banner* — admin division |
| `town` | 48 | ✅ | Town |
| `province` | 36 | ❌ | Province-level admin division |
| `adm5` | 16 | ✅ | 5th-order admin division (populated) |
| `abandoned` | 15 | ❌ | Abandoned place — not a live settlement |
| `cities` | 13 | ✅ | Data artifact of `city` |
| `area` | 12 | ❌ | Generic administrative area |
| `village` | 10 | ✅ | Village |
| `historical` | 9 | ❌ | Historical place — not a live settlement |
| `settlement` | 9 | ✅ | Settlement |
| `oblast` | 8 | ❌ | Oblast — admin division |
| `gov_seat` | 6 | ✅ | Government seat (populated) |
| `special municipality` | 6 | ✅ | Special municipality |
| `administrative zone` | 5 | ❌ | Administrative zone |
| `region` | 4 | ❌ | Region-level admin division |
| `destroyed` | 3 | ❌ | Destroyed place — not a live settlement |
| `township` | 3 | ✅ | Township |
| `religious` | 2 | ❌ | Religious site — not a settlement |
| `subdistrict` | 1 | ✅ | Subdistrict (populated) |
| `historical_capital` | 1 | ❌ | Former capital — not a live settlement |


### Germany

Destatis GV-ISys Textkennzeichen describes the municipality's official legal class:
60 → `municipality / Markt`, 61 → `city / kreisfreie Stadt`, 62 → `city / Stadtkreis`,
63 → `city / Stadt`, 64 → `municipality / Gemeinde`, 67 → `city / große Kreisstadt`.
The class follows the Land's municipal law as recorded in the federal register, not a population threshold.
The 30 September 2026 edition and its GV100AD record description are the source of these codes.
Land is level 1; a current Regierungsbezirk adds a tier, as does a Kreis; an independent city skips the Kreis tier.
Gemeindeverbände are cooperative administrative bodies, not an extra territorial tier for these municipality rows.
A missing Kreis link is not filled by this classification patch. Sections and former municipalities cannot borrow a successor's class.
Sources: [Destatis GV-ISys](https://www.destatis.de/DE/Themen/Laender-Regionen/Regionales/Gemeindeverzeichnis/_inhalt.html),
Data licence Germany – attribution – version 2.0 (dl-de/by-2-0).

### Canada

Statistics Canada's census subdivision (CSD) type records the municipal designation adopted by provincial or territorial law;
it also includes statistical equivalents that must not be inferred to be legal municipalities.
For independently bound legal CSDs: CY/C → `city / city`, T/TV → `town / town`, VL → `village / village`,
V → `city / ville`, MÉ → `municipality / municipalité`, MU/M → `municipality / municipality`,
TP → `municipality / township`, CT → `municipality / canton`, P → `municipality / paroisse`,
DM → `municipality / district municipality`, RM → `municipality / rural municipality`,
MD → `municipality / municipal district`, HAM → `locality / hamlet`, SV → `village / summer village`,
SM → `municipality / specialized municipality`.
Unlisted classes, nonmunicipal statistical CSDs and ambiguous former municipalities remain held.
Province/territory is level 1; existing documented level 2 or 3 is retained, otherwise the province/CD/CSD hierarchy gives level 3.
A CSD and its same-named population centre are distinct entities; a CSD total or class is never assigned to the latter.
Sources: [2021 Census Dictionary, CSD](https://www12.statcan.gc.ca/census-recensement/2021/ref/dict/az/definition-eng.cfm?ID=geo012),
2021 boundary attributes and 2025 CSD register, under the Statistics Canada Open Licence.

### Australia

In `AU.json`, an LGA row is the local-government territory: `municipality` at level 2,
with its jurisdiction-published status in `type_local` (for example City, Shire, Council,
Regional Council, Aboriginal Shire or Municipality). City status on an LGA does not make
it the separate town of that name. Bind a namesake row using its own Wikidata item,
official ABS LGA code/name/state and the unchanged point inside its LGA boundary.
A gazetted populated place is `locality` at level 3, with its gazetteer class in
`type_local`, only when name, state, point and its own place item agree.
A town bound to its own ABS Urban Centre and Locality (UCL) takes the ABS ASGS Edition 3
class Urban Centre, stored as `urban centre` in `type_local`, when its own unit is an Urban Centre. A suburb or locality
bound to an ABS SAL retains the class from its openly licensed state locality data.
The Geoscience Australia gazetteer is used to cross-check names; no label or code from it is stored in a row.
Burnie 204242, which #2370 identified through it, is held until its own ABS binding is proved.
The reviewed [AU type ledger](.github/fixes-docs/ledgers/types_au_v5x.jsonl) and
[shared source catalogue](.github/fixes-docs/ledgers/types_au_v5x.sources.json) retain
exact edition, retrieval date, source hash and attribution. Conflicting identity,
former-unit statements or an out-of-boundary point remain held; no coordinate, name,
identifier, parent or table change is authorized by this type correction.

### Mexico

Localidades at level 3 link by `parent_id` to their own level-2 municipio or Mexico City alcaldía city row; an official cabecera point may represent a municipio only when it lies inside that municipio, and its population is the municipio total.

In `MX.json`, `adm1` is a state-capital town, `adm2` a municipal-seat town (GeoNames PPLA2) and
`municipality` the municipal territory itself (GeoNames ADM2), so a municipality and its seat town can both
appear (e.g. Medellín and Medellín de Bravo). To list only settlements in Mexico, leave out `municipality`.

For reviewed rows, INEGI catalogue AMBITO U/R maps to `locality / localidad urbana` or `locality / localidad rural` at level 3; cabecera is a seat role and does not itself establish urban class. A legacy place-typed row is corrected to `municipality / municipio` at level 2 only when its literal v4 own item is the municipio (own P3801 and municipality class), the official code/name/state and current municipal polygon agree, and the unchanged point lies inside that territory. An item naming the seat cannot take its municipality's class.

### Poland

In `PL.json`, `municipality` is a gmina (`gmina wiejska` or `gmina miejsko-wiejska`), the council area at level 3,
not a town. An urban-rural gmina and its town can share a name (Krobia, Nowogrodziec), and the gmina's population
includes the town's, so do not add the two. An urban gmina (`gmina miejska`) is the town itself and is typed `city`.
Villages (`village` / `wieś`) and towns (`city` / `miasto`) are level 4, linked by `parent_id` to their gmina where
the gmina has a reviewed row (55 level-4 villages and towns are not yet linked). This describes reviewed rows. The 56 legacy `adm3` rows remain held; no `adm2` rows remain.
For example, Abramów (85775) still carries a gmina's Wikidata item without a unique own current SIMC,
so keep these rows in a settlement list. Jastrzębie-Zdrój (86528) is now a reviewed level-2 city with its own city-county link.
The two retained Warsaw rows (88480 and 88481) both represent the national capital and use `capital / gmina miejska / 2`,
with their own city-county link; the `capital` role takes precedence over the generic `city` class. Many gminy have no separate row for their seat yet, so leaving out
`municipality` would drop that place too. The settlement filter below keeps Polish rows until v7 reviews them, so its
results include gminy.

### Cuba

In `CU.json`, a reviewed municipio is a city-table row `municipality / municipio` at level 2,
directly under its province (state, level 1), with `parent_id: null`. Its seat town is a separate entity.
Reviewed towns retain their types, use level 3, and link by `parent_id` only when their own item's
P131 or an official source names the municipio and their unchanged point lies within it.
To list only settlements in Cuba, leave out `municipality`. Isla de la Juventud is the state CU-99;
there is no duplicate municipio row in cities. Existing names, IDs and points are preserved, including
the 33 names beginning "Municipio de" and San Germán (the Urbano Noris municipio row).
Unknown item scopes, unavailable or conflicting points and the Guantánamo Bay naval base area remain held.
The [compact ledger](.github/fixes-docs/ledgers/cu_munis_v5x.jsonl) and its sources sidecar record
each changed row, archived evidence, point checks and held cases. New names use the standard Spanish
form with diacritics (the municipio's own Wikidata Spanish label where it is the same name), not ONEI's table
typography; Wikidata CC0 supplies their own-item points. geoBoundaries/OSM ODbL geometry is
checking evidence only. No ONEI population is imported.

### Greece

In `GR.json`, `municipality` is a municipal territory (e.g. Lake Plastiras, Pangaio), not a town, and Mount
Athos's monasteries are `religious`. The retained Lesbos regional-unit row (cities 154255) is
`administrative district / περιφερειακή ενότητα`, level 2, under North Aegean. Counties 5093 is its
county-table counterpart; both IDs remain and the city-table row has no city parent; see the
[correction ledger](.github/fixes-docs/ledgers/triage_small_v6x.jsonl). To list only settlements in Greece,
leave out `municipality`. The settlement filter below still returns the Lesbos row, because excluding it is a
filter change and waits for v7; leave out 154255 yourself if you need to.

### Netherlands

In `NL.json`, `municipality` is a gemeente. A BAG woonplaats (a named place within a gemeente) is `city` when an official
source names that place itself as a city (the Rijksdienst voor het Cultureel Erfgoed's historic-city inventory or the
municipality's own publication, with no current municipal text calling it a village; see the
[evidence ledger](.github/fixes-docs/ledgers/NL_city_identity_2026-10.csv)), and `locality` otherwise; both keep
`type_local` `woonplaats`. This is a documented identity, not a legal status, as the Netherlands has no statutory city
category today. Older `city` records outside the woonplaats set (Eindhoven, Delft) were not reviewed, so `type = 'city'`
alone is not a complete list of Dutch cities; use the settlement filter below. Most
gemeente records are also the place itself (Haarlem, Hilversum) and belong in a settlement list. Records named
"Gemeente …" (Gemeente Groningen, Gemeente Smallingerland …) are the municipal territory beside separate records for
its places: a town of the same name (Groningen) or places with other names (Drachten, in Smallingerland). To list
only settlements in the Netherlands, leave out the records whose name starts with "Gemeente ".

### New Zealand

In `NZ.json`, settlements have no legal status. `type_local` keeps Stats NZ's 2026 urban-rural class and `type` follows
it: a major or large urban area is `city`, a medium or small urban area is `town`, a rural settlement is `locality` and a
suburb is `section`. A place the New Zealand Geographic Board lists as an official town (LINZ NZ Place Names, feature
type Town) or that its council names as a town is at least `town`, whatever its size class (Fairlie, Waiouru). The
classes are statistical sizes, not city status. District and city councils are county records (#2006).

### South Africa

In `ZA.json`, places have no legal town or city status. A place matched to a Statistics South Africa Census 2011 main
place is `locality` with `type_local` `main place`: a statistical class, not a legal status or a population threshold.
Local municipalities stored as cities are `municipality / local municipality` at level 3. Metropolitan and district
municipalities are county records; rows for them in `ZA.json` are typed `county` and wait for removal in v5.0.0.

### Kazakhstan

In `KZ.json`, the category is the one in the KATO classifier: `city / қала`, `town / кент`, `village / ауыл`. Cities
of republican significance are at level 1, of regional significance at 2 and of district significance at 3. A town or
village is at 3, or at 4 when it lies in a rural okrug; a "conditional" city or village administration in KATO is not
a unit and adds no level. Districts (аудан) are county records; rows for districts in `KZ.json` are typed `county`, and
their removal is queued for a major release. Where a district row and a county record share the district's own
Wikidata item, they are the same entity. `county_id` is the containing district, so a village in a rural okrug (level 4) links to
its district (level 2); `parent_id` is the record directly above, and is empty when that tier has no record.

### Tanzania

In `TZ.json`, a record that is itself a city, municipal or town council is `municipality` at level 2 with the
council's Swahili category (`Halmashauri ya Jiji`, `Halmashauri ya Manispaa`, `Halmashauri ya Mji`). A record of the
town or city a council is named after is not the council: it keeps its own identity and is not typed until a register
of settlements binds it. Levels follow the census hierarchy: region 1, district or council
2, division 3, ward (`section / kata`) 4. Rows for districts are typed `county / wilaya` at level 2, and their removal is
queued for a major release; Tanzania has no county records yet.

### United States

For reviewed US places, `type` follows the Census Bureau's official legal/statistical
area description (LSAD), rather than population size or county-seat status:
LSAD 25 is `city / city`, 43 `town / town`, 47 `village / village`, and
21 `borough / borough`. A census-designated place (LSAD 57, FUNCSTAT S) is
`locality / census designated place`, including large CDPs. Puerto Rico's
statistical places have LSAD 55 (`comunidad`) or 62 (`zona urbana`) and are level 3.
A Puerto Rico municipio is a county equivalent (LSAD 13), typed `municipality / municipio / 2`
only when its own item is classed as a municipio and its own GNIS code equals the Census
county code. This review (#1643, `us_ld_v6x`) covers Cidra, Gurabo, Hatillo, Lajas, Las Piedras,
Maunabo, San Lorenzo, Santa Isabel and Villalba, plus Rio Lajas, the one `locality / comunidad / 3`.
The nine municipios leave the settlement filter below.
A second review (#1643, `pr_muni_v6x`) proves 28 more by the same rule, San Juan, Caguas, Carolina and
Arecibo among them. They carry `type_local` `municipio` and level 2 but keep their published type
`city` until v7. Most have no separate row for their town, so retyping them now would drop Puerto
Rico's main cities from the settlement filter, and a filter change waits for a major release.
A third review (#1643, `pr_muni2_v6x`) adds 25 on the same terms. For 24 of them a second, later row such as
`Ciales Municipio` names the same municipio. The row with the proved own item is the municipio; the
other keeps its values and waits for v7 as a disclosed duplicate, listed in the ledger.
Select Puerto Rico's municipios by `type_local = 'municipio'`, not by `type`.
Other Puerto Rico rows remain held until their municipio or town identity is proved.
Under contract 6, reviewed US territorial units use `municipality`, with their legal
category in `type_local`: `town`, `township`, `charter township` or `plantation`.
A territorial town is not its seat or its contained village/CDP. The 776 New York
territorial towns added in #2170 (never published under contract 5) are therefore
`municipality / town`; all 6,298 territories added by that PR are `municipality`.
Their contained places keep separate rows and their own place categories. Reviewed
incorporated places (including a city, borough or village coextensive with an MCD)
keep their place category; a county-subdivision code alone does not authorize retyping
a settlement. These reviewed units are level 3 under the state/county framework.
GNIS populated-place names alone do not establish legal incorporation or authorize
a containing town's population.

**Upgrade the settlement filter:** also exclude US `municipality` rows, including
`municipality / town`. A unit's population includes its contained settlements; do
not add the unit and place totals together. This rule changes in v6.0.0. The
[review ledger](.github/fixes-docs/ledgers/v6_contract.jsonl) binds each retyped NY row to #2170's
creation record, Census county subdivision and unchanged full row.

**Released-row exception:** 1,478 older rows with reviewed territorial-town
bindings still retain their published `town / town` classification in this bounded
release. They are inventoried by id in the adjacent [sources registry](.github/fixes-docs/ledgers/v6_contract.sources.json)
and await v7 review; this patch does not retype them. Consequently, the filter below
still returns those legacy territories. One released incorporated place, Bethel Park,
PA (112287, Census LSAD 37), is typed `municipality` for its Pennsylvania legal class, so
the US exclusion leaves it out; retyping a released row waits for v7. It is a documented
starting filter, not a verified complete list of US settlements. Never exclude every `town / town` row:
incorporated place towns use that pair too; use reviewed entity identities for any
stricter application-specific selection.

**Nine more released townships keep their type until v7.** Annville (111357), Belleville (112106), Clark (114119), Lawrence Park (120239), Montgomery (153289), Parsippany-Troy Hills (123890), Piscataway (124282), West Bloomfield (128828), Winfield (129399)
carry their legal word in `type_local` and level 3, but keep the published type `city` or `locality`.
None of them has a separate row for its town, so retyping them now would drop places such as Piscataway
and Belleville from the settlement filter, and a filter change waits for a major release. The
[ledger](.github/fixes-docs/ledgers/mixed_rows_2027_01_v6x.jsonl) lists them.

A village or CDP inside a same-named town is a separate entity. Each binding must
agree with its row's own Wikidata GNIS (P590), FIPS (P774), or explicit instance
class (P31), without a conflicting identifier. Rows without an item cannot bind
a county subdivision with a nearby same-named place or CDP. Ambiguous matches,
duplicate keys on one Census entity, special consolidated governments and unproved
legacy identities stay held; this convention does not assert that every existing
US row is reviewed. Population 2020 is the count of the bound entity itself.
A missing county link is filled only when the whole entity belongs to one county.
See the [2024 Gazetteer LSAD and FUNCSTAT fields](https://www2.census.gov/geo/docs/maps-data/data/gazetteer/2024_Gazetteer/2024_Gaz_place_national.zip),
[Census LSAD definitions](https://www.census.gov/library/reference/code-lists/legal-status-codes.html)
and the [per-record evidence ledger](.github/fixes-docs/ledgers/us_places_v5x.jsonl).

Reviewed rows bind a 2020 Census place only through their own P774 equal to its GEOID, their own P590 equal to its ANSI code, or an own P31 incorporated-place or CDP class with one same-name, same-kind place in the same state; every route requires strict stored-point containment. Any conflicting own P774 or explicit township or other county-subdivision P31 blocks a place binding, including township-only items and mixed township/place classes. LSAD 25/43/47/21/57 supplies the existing place classification at level 3, and every accepted place binding with no population year of 2010 or later receives that place’s 2020 P1 total and population_year 2020. Class-bound rows additionally require every own P590 to equal the ANSI code or identify a GNIS feature strictly inside the polygon. Retained own-item neighborhoods and unincorporated communities keep their proved classifications. Additional nonhistorical own GNIS Populated Place bindings use `locality / unincorporated community / 3` outside incorporated places or `section / neighborhood` inside one independently proved incorporated parent, with parent_id empty or already that parent and level equal to parent level + 1. Historical names, former CDPs without a 2020 CDP, Puerto Rico and ambiguous bindings remain held in the combined [US type ledger](.github/fixes-docs/ledgers/us_tld_v6x.jsonl).

The [US item and former-CDP ledger](.github/fixes-docs/ledgers/us_fix3_v6x.jsonl) applies the preceding binding veto to both current and proposed own items before correcting or supplying an item through a same-name, same-state 2020 Census place with strict stored-point containment and an exact own P774 GEOID or P590 ANSI code, or through an own P590 for the unique same-name GNIS Populated Place within 1 km with no other within 5 km, uses the preceding classification and population rules for accepted Census bindings, and permits the formerly held former-CDP rows as `locality / unincorporated community / 3` only with a nonhistorical own GNIS Populated Place, no own item P774 or P590 matching any 2020 Census place or county subdivision, no same-name 2020 place in the state and a point outside every 2020 incorporated place and CDP; Items already owned by another CSC row and county or independent-city duplicate records remain unchanged for v7; Puerto Rico, abandoned missing-item rows, conflicting identifiers, township or county-subdivision classes and ambiguous bindings remain held.

### Spain

Spanish municipios are `municipality / municipio`. They are level 3, or level 4 where a
statutory county tier sits between the province and the municipio. Provinces are level 2;
the statutory counties are level 3. Select municipios by `type_local = 'municipio'`, not by
level: `level = 3` no longer selects every Spanish municipio.

INE singular population entities are `locality / entidad singular de población`, one level
below their municipio. Núcleos are `locality / núcleo de población`, two levels below their
municipio. Thus they are levels 4 and 5 without the county tier, or 5 and 6 with it. A known
intervening tier still counts when it has no row. These are separate scopes: a settlement
keeps its own item and population when a municipio is added.

Official municipal districts use `section / distrito` (`districte` in Barcelona), one level
below their municipio. Neighbourhoods use `section / barrio` (`barri` in Barcelona,
`barriada` in Palma), one level below their verified district. Barcelona, Pamplona, Burgos,
Palma and Zaragoza document rule 6's urban-containment model for reviewed neighbourhoods
whose district row is absent: one level below their municipio. The reviewed direct
neighbourhoods in Barcelona and Palma are therefore level 5; those under a level-3
municipio are level 4. Madrid uses district ancestry for Costillares (the Pinar de
Chamartín row) and the urban-containment model for Las Tablas, a municipally recognised
functional barrio rather than an administrative barrio. A missing verified parent remains
null; no settlement row substitutes for a municipio. The Centro district retains row 33695
and item Q1763376. See the [Spain scope ledger](.github/fixes-docs/ledgers/es_scope_v6x.jsonl)
and [county level ledger](.github/fixes-docs/ledgers/es_county_levels_v6x.jsonl) for the
reviewed per-row decisions. Unproved identity or depth remains held.

Catalonia (including Aran), Aragón, Álava, El Bierzo, the Canary Islands and the Balearic
Islands have statutory regional units: comarcas, Aran's `entitat territorial singular`,
Álava's cuadrillas, and the island councils (`cabildo insular`, `consell insular`). Each
recorded unit is a level-3 county in `contributions/counties/ES.json`. Municipios and
proved places inside them link to it through `county_id`. Aragón's memberships remain
held pending source evidence. Regions without a statutory tier keep municipios at level 3
and do not gain artificial county records or reserved blank levels.

The reviewed Spain municipio package (#2297) brought Spain to 8,962 rows: 661 new municipios and 104 reused existing municipio rows; eight unmerged duplicate additions were discarded. All 20 proposed population clears were rechecked: 9 master values restored and held, 9 exact other-unit totals cleared, La Vall d'Alcalà's 348,901 cleared, and Galera replaced with its own 2025 municipio count. At that point Spain L/D was 99.43% and dated population 96.54%; later pull requests have since added rows.

### Uruguay

In `UY.json`, a centro poblado's legal category maps to `city / ciudad`, `town / villa` or
`village / pueblo`; the existing `town / pueblo` spelling of the English category is corrected only
on independently bound rows. A census locality without an established finer legal category is
`locality / localidad`. These are categories, never population thresholds. The open INE
*Toponimia y categorización jurídica oficial de las localidades* register is historical (2004,
georeferenced 2025), so it alone does not establish a place's current legal status. Legislative
category acts, for example [Law 12,297 (25 de Agosto)](https://www.impo.com.uy/bases/leyes/12297-1956),
provide the legal basis for these terms. The [evidence ledger](.github/fixes-docs/ledgers/uy_types_v5x.jsonl)
keeps each applied category and any field held for further legal review.
A `municipality / municipio` denotes the territorial local-government unit established under
[Law 19,272](https://www.impo.com.uy/bases/leyes/19272-2014), at level 2 beneath the departamento
(level 1). Its seat locality is a different entity; locality census counts are never municipal counts.
A locality wholly within one municipio has level 3; a locality outside the municipal layer has
level 2. Partial overlaps and localities crossing municipios have their level held for review.
The documented Montevideo urban-containment model keeps the city at level 2 and its official
`section / barrio` records at level 3, with Montevideo as their city parent. Barrios are not
independent census localities and do not receive Montevideo's total population.
`parent_id` should identify the verified immediate same-dataset parent, or be null when that
parent has no record. This patch makes no ancestry changes; containment alone is not a reviewed parent link. Legacy `adm1` rows remain held where their unit/place identity
cannot be reconciled under the published model; no unit is relabelled as its seat.
Population uses INE's `POB_TOT_23`: persons enumerated by the census operation or administrative
enumeration, excluding people experiencing street homelessness. It is not the departamento total.
INE permits free reuse with source attribution in the dataset's embedded metadata; the ledger
retains that notice, the Uruguay Open Data Licence reference, edition, retrieval time and checksums.

### Ukraine

For independently bound Ukrainian rows, the Ministry's KATOTTH codifier
(7 July 2026, Order 1321; original Order 290 of 26 November 2020,
category appendix in the edition of Order 48 of 19 January 2024) maps
M (М) to `city / місто`, X (Х) to `town / селище`, and C (С) to
`village / село`. The codifier uses Latin category letters. X is the current
settlement category, including former urban-type settlements; an old urban-type
label alone does not establish today's category.
Ordinary settlements are level 4: oblast 1, raion 2, hromada 3, settlement 4.
K is `city / місто, що має спеціальний статус` at level 1 (Kyiv or Sevastopol).
B, район у місті, maps to `section / район у місті`; a district directly
under a special-status city is level 2. P, район, belongs in counties at level 2;
H, територіальна громада, is the basic municipality at level 3; O denotes
an oblast or the Autonomous Republic of Crimea at level 1 in states.
These unit categories never authorize replacing a unit with its seat.
Legacy or reformed units whose v4 scope is unproved remain held in this regular release.
Only type, local type and level change; the territorial policy and stored membership stay in force.
The [compact ledger](.github/fixes-docs/ledgers/types_ua_v5x.jsonl) records applied bindings and official-bound holds.
Sources: [Ministry codifier and category appendix](https://mininfra.gov.ua/diialnist/rozvytok-mistsevoho-samovriaduvannia/kodyfikator-administratyvno-terytorialnykh-odynyts-ta-terytorii-terytorialnykh-hromad),
CC BY 4.0. Wikidata's KATOTTH property is P9435, and KOATUU is P1077.

### Portugal

Reviewed concelhos use `municipality / município` at level 2; current freguesias
use `section / freguesia` at level 3, beneath the district or autonomous region
(level 1) and municipality (level 2). A freguesia is a territorial unit with its
own government, not automatically its same-named settlement.
Legal cidades use `city / cidade` and vilas `town / vila`, at level 3 under
PT.json's existing place convention; lugares use `locality / lugar` at level 4.
Legal place status does not establish that the place is a civil parish.
A cidade or vila requires its dated elevation law; population and administrative-seat
status do not determine the category. Santa Catarina da Serra is a vila under
[Lei n.º 65/2001, de 12 de julho](https://files.diariodarepublica.pt/1s/2001/07/160a00/42374237.pdf).
A municipality and its seat can share a name: the row's own Wikidata item,
own P6324 (DICOFRE) code, official CAOP name/district and containing boundary
decide its identity. A former parish cannot borrow a current successor's class.
Conflicting codes, ambiguous identities, and unproved literal v4 continuity remain held.
Only type, local type and level change; existing ancestry and membership are retained.
The [compact ledger](.github/fixes-docs/ledgers/types_pt_v5x.jsonl) records changed rows
and holds with an official binding; its adjacent sources registry records revisions,
editions, licence notices, retrieval dates and exact response hashes.
Source: DGT [CAOP2025](https://www.dgterritorio.gov.pt/atividades/cartografia/cartografia-tematica/caop),
licence **CC-BY 4.0**. DGT's exact licence statement is preserved in the sources registry:
reuse is free, with attribution to Direção-Geral do Território. Island containment uses
Esri Portugal's CAOP2025 mirror under CC-BY-4.0; no geometry or points are copied into rows.

### Morocco

In `MA.json`, a reviewed commune is `municipality / جماعة`, bound by its own HCP RGPH 2024 legal register code
(Wikidata P11958). The commune is the territorial unit, not its seat village or town, which can share its name.
The urban or rural subtype is set only where the register proves it. Levels, points and ancestry are unchanged.
These rows were `adm3` before, and the settlement filter below returns them as it did then; Morocco has no
documented exclusion.

### Serbia

In `RS.json`, a reviewed opština is `municipality / opština`, bound by its own RZS register code (Wikidata P3727).
The municipality is the territory, not its seat: the census lists Lapovo municipality, Lapovo varošica and Lapovo
selo separately. A row whose v4.0 identity is unresolved changes only with a reviewed classification event.
The settlement filter returns these rows as it did when they were `adm3`; Serbia has no documented exclusion.

### Taiwan

In `TW.json`, an ordinary district (區) of a special municipality or provincial city is `section / 區` at level 2,
under its level-1 municipality, bound by its own MOI township code. Mountain indigenous districts, which have their
own councils, are not covered by this rule. #1935 typed the first 163 city districts this way. The settlement filter
includes both `district` and `section`, so its result is unchanged.

### United Kingdom

A Scottish NRS locality (own S19 code) sits at level 3: Scotland (level 1), council area (level 2), locality
(level 3). Historic parishes are not a current tier, so they do not add a level. Only the level changes; type and
links are kept, and village status is not inferred from the locality code.

For England, Wales and Northern Ireland, the merged
[gb_tld_v6x](.github/fixes-docs/ledgers/gb_tld_v6x.jsonl),
[gb_city_v6x](.github/fixes-docs/ledgers/gb_city_v6x.jsonl) and
[gb_city2_v6x](.github/fixes-docs/ledgers/gb_city2_v6x.jsonl) packages apply these mappings:

- England and Wales: an own ONS built-up area is `town / built-up area` or
  `village / built-up area`; the reviewed ONS Minor size class maps to village and the other
  admitted sizes to town. A bound 2011 ONS built-up area sub-division has
  `type_local: built-up area sub-division`; its independently proved town, village or section
  type is retained. A 2011 sub-division is not 2022 built-up-area geography.
- A proved own English civil parish or Welsh community keeps its legal scope. The reviewed
  town council style maps to `town / town`; the other admitted parish/community rows map to
  `village / civil parish` in England or `village / community` in Wales.
- Northern Ireland: a proved own NISRA statistical settlement is `town / settlement` for
  published bands A–E and `village / settlement` for F–H. Official UK city status maps to
  `city / city`. A settlement band alone does not establish legal city status.
- The later own-item corrections map town or market town to `town`, village to `village`,
  and suburb, area of London, neighbourhood or central business district to `section`.
  Generic settlement, administrative or resort classes alone do not decide the type.
  These type-only corrections do not supply a local designation or level.

Depth follows the proved current district/state chain: level 4 below an English two-tier
county and district, and level 3 below a single-tier English authority, Welsh principal area
or Northern Ireland district. Legal parish/community and statistical settlement scopes
remain distinct. A local designation, level, county or city parent is set only where its
own binding is proved; an unavailable binding stays held.


### Italy

Italy keeps municipal territories, historical territories and inhabited places distinct:

| Entity | `type` | `type_local` | `level` |
| --- | --- | --- | --- |
| Current municipality | `municipality` | `comune` | 3 |
| Census population centre | `locality` | `centro abitato` | 4 |
| Census inhabited nucleus | `locality` | `nucleo abitato` | 4 |
| Census productive locality | `locality` | `località produttiva` | 4 |
| Urban neighbourhood | `section` | `quartiere` | 5 |
| Comune abolished by merger, retained as its historical territory under the successor comune | `locality` | `ex comune` | 4 |
| Named inhabited subdivision (frazione) of a current comune | `locality` | `frazione` | 4 |

An `ex comune` represents the former municipal territory, not its capoluogo; it never
takes a census-centre population. A frazione is not automatically identical to the
census locality containing it: several named places can share one census centre.
Existing census classes keep their established meanings. Level 4 is database depth
below comune, not one uniform statutory tier. Set `parent_id` only to an independently
and uniquely proved successor or containing comune row; leave it unchanged when that
row is absent or ambiguous. A missing link does not change the represented entity.

[ISTAT SITUAS](https://situas.istat.it/web/#/home/in-evidenza?id=129&dateFrom=1991-01-01)
supplies extinction dates, successors and merger laws. [Census 2021 localities](https://www.istat.it/notizia/basi-territoriali-e-variabili-censuarie/)
supply census names, classes and locality polygons; ISTAT's 1 January 2026 boundaries
establish current comune containment. ISTAT data are reused under **CC BY 4.0** with
attribution in [SOURCES.txt](.github/licenses/SOURCES.txt). Municipal and other official
sources establish frazione names and membership; Wikidata's own items (CC0) corroborate
identity. The [Italy ledger](.github/fixes-docs/ledgers/it_tld2_v6x.jsonl) records each
decision, source edition and unresolved parent or identity.

The documented SQL and JavaScript settlement filter returns all these Italian classes
when coordinates are present, including `locality / ex comune` and `locality / frazione`.
It also retains Italian comuni. This is a limitation for settlement-only use: an
`ex comune` is a historical territory and its inclusion does not establish a current
inhabited settlement. Consumers needing only inhabited places should additionally
exclude `country_code = 'IT' AND type_local = 'ex comune'` and review municipal seats.
This classification package does not alter the published filter.

## Filtering to genuine settlements

For use cases like *"find the nearest city, town, or village to a location"*,
exclude the admin-only and non-place types. An **exclusion list** is more
robust than an include list, because any new settlement-style value added in
future is kept by default.

**Exclude these types:**

```
county, regency, prefecture, parish, banner, province, area, oblast,
administrative zone, region, abandoned, historical, destroyed, religious,
historical_capital
```

In Cuba, Mexico, Greece and the United States, also exclude `municipality` (the municipal territory; see [Cuba](#cuba), [Mexico](#mexico), [Greece](#greece), [United States](#united-states)).
Romanian comune and Polish gminy stay in until v7 reviews their seats, because many seats have no row of their own yet; see [Romania](#romania) and [Poland](#poland).
US legacy territorial towns retained as `town`, and Bethel Park, PA (112287), are explicit limitations; see the US section.
In Vietnam, also exclude `municipality`: since the July 2025 reform it is a commune, ward or special zone (`xã`, `phường`,
`đặc khu`) directly under the province, a territory formed from several old units; former cities and towns stay as
`city` / `đô thị loại II` and `town` / `đô thị loại III` urban places (#1977).
In the Netherlands, exclude the records named "Gemeente …" (see [Netherlands](#netherlands)).

The filter keeps `section` rows, the neighbourhoods, districts and other parts of a city, and in several countries it
keeps both a municipality and the settlements inside it, so it can return a place and its parts together. A part's
population is part of the population of the unit that contains it, never extra. Rio de Janeiro's row carries the whole
city's 6.7 million, and its bairros' own counts, Copacabana's 128,919 among them, add up to about 6 million of those
same people. In Spain a municipio and its main village (`locality / entidad singular de población`) often share a name
and a point: Puigcerdà the municipio has 10,035 people and Puigcerdà the village 7,909 of them, so a name search returns
both, told apart by `type`. To sum or rank populations, count a unit or its parts, not both: leave out rows whose `type`
is `section`, and in Spain count the municipio rows.

### SQL

```sql
SELECT *
FROM cities
WHERE (
  type IS NULL          -- keep null-type rows (see "Records with no type")
  OR type NOT IN (
    'county', 'regency', 'prefecture', 'parish', 'banner', 'province',
    'area', 'oblast', 'administrative zone', 'region',
    'abandoned', 'historical', 'destroyed', 'religious', 'historical_capital'
  )
)
AND (country_code NOT IN ('CU', 'MX', 'GR', 'VN', 'US') OR type IS NULL OR type <> 'municipality')  -- CU/MX/GR/VN/US municipality = territory
AND NOT (country_code = 'NL' AND name LIKE 'Gemeente %')  -- NL municipal territory beside its town
AND latitude IS NOT NULL
AND longitude IS NOT NULL;
```

> **Note on `NULL`:** `type NOT IN (...)` evaluates to `UNKNOWN` (not `TRUE`)
> for rows where `type` is `NULL`, so it would silently drop them. The
> explicit `type IS NULL OR ...` keeps null-type rows, matching the
> JavaScript filter below. Drop the `type IS NULL` clause if you'd rather
> exclude them.

### JavaScript

```js
const EXCLUDED_TYPES = new Set([
  'county', 'regency', 'prefecture', 'parish', 'banner', 'province',
  'area', 'oblast', 'administrative zone', 'region',
  'abandoned', 'historical', 'destroyed', 'religious', 'historical_capital',
]);

const settlements = cities.filter(
  (c) => !EXCLUDED_TYPES.has(c.type)
    && !(['CU', 'MX', 'GR', 'VN', 'US'].includes(c.country_code) && c.type === 'municipality') // CU/MX/GR/VN/US municipality = territory
    && !(c.country_code === 'NL' && c.name.startsWith('Gemeente ')) // NL municipal territory beside its town
    && c.latitude != null && c.longitude != null
);
```

This keeps all `city`/`adm*`/`town`/`village`/`section`/`locality`-style rows
(including admin seats like Dallas and Sydney) while dropping pure
administrative units and defunct places under the exclusions above. US legacy
territorial towns still typed `town`, Romanian comune and Polish gminy remain included; the filter cannot establish
settlement identity for unreviewed rows.

### Records with no type

About **1,900** rows have a `null` type. They are a mix of legitimate places
and unclassified entries. For strict settlement queries, the safest signal is
the presence of valid coordinates (`latitude`/`longitude` not null), and —
where available — a non-null `population`.

## What a population counts

A `population` covers the unit the row stands for, and `population_year` is the year of the count.

- A municipality row holds the whole municipality, with all its villages.
- A settlement row (`locality`, or a local class such as `naselje` or `Ortschaft`) holds that settlement alone.
- In the Netherlands the year tells the two apart. 2021 is the built-up area of the town, 2026 the whole municipality.
- In Morocco a population dated 2024 is the whole commune with its countryside, even on a row whose type is plain `city`.
- In Jamaica a population dated 2022 is one census community, and the office calls it preliminary.
- A row with a population and no year has no known source. Don't rank it against dated rows.

**State file.** A population with a year is the office's count for the whole state, province or region. Regions and their provinces count the same people, and the years can differ between the two. In the Philippines a province's count leaves out the highly urbanised cities.

**County files.** The United States, Canada, Austria, Poland, Germany, France, Belgium, Hungary, Slovakia, Switzerland, Australia, Kazakhstan, New Zealand and England have populations in `contributions/counties/`. They count the same people as the towns inside them, so use one file or the other. Vienna, Berlin and Hamburg have no county row. Germany's 19 Regierungsbezirke are empty on purpose, because their districts already hold the same people.

In England and Wales a population dated 2025 is the office's estimate for the council's own area, and in New Zealand one dated 2026 is a rounded, provisional estimate. A town can have more people than its district there, because its built-up area can cross the border. Sheffield and Barnsley are empty, because their border moved in April 2025.

In Australia a county row is a council, and a council can cover only the centre of the city it is named after. The council of Sydney has 241,797 people, while the city row Sydney holds 4,830,047 for the whole urban area. The Australian and Kazakh rows don't add up to the whole country, because some areas have no row.

In Canada the count covers the county itself, not the census area of the same name. The County of Middlesex has 78,110 people, because the city of London doesn't belong to it. First Nations reserves are left out in Ontario, Quebec and Nova Scotia. The regional districts of British Columbia include the reserves that the census counted. Four Quebec rows are empty, because their borders changed after the census.

## Related

- [#1303 — Counties should be returned separately from cities](https://github.com/dr5hn/countries-states-cities-database/issues/1303) (tracking the cleanup)
- [Administrative structure policy](ADMINISTRATIVE_STRUCTURE.md) (official categories, `type_local`, `level`, `parent_id`, the counties dataset)
- [Multi-level territories policy](MULTI_LEVEL_TERRITORIES.md)
- [Disputed and special territories](DISPUTED_AND_SPECIAL_TERRITORIES.md)

### China city hierarchy depth

CN city `level` follows depth in the official hierarchy: prefecture 2, county-level unit 3, township 4.
County-level units directly under a province-level municipality or a province are 2 (for example the districts and counties of Beijing, Tianjin, Shanghai and Chongqing, and Hainan's directly administered county-level cities and counties); their townships are 3, as are townships directly under no-county prefectures such as Dongguan and Zhongshan.
Unproved tiers, own-item/type conflicts and excluded territories remain held in the [per-record ledger](.github/fixes-docs/ledgers/cn_levels_v5x.jsonl).

Where any row of a linked prefecture group was not proved, the whole group keeps its older levels (prefecture 1, county-level 2) for now, so no parent link skips or repeats a level. Held groups include Jiayuguan, whose three districts were abolished in 2019, and Jiangmen, Dongguan and Zhongshan in Guangdong. The per-record ledgers mark every held row; this page keeps no running count, because each province's pull request would otherwise have to change it.


### Romania

A UAT (unitate administrativ-teritorială) is a level 2 city-table row under its județ: a comună has type `municipality` and type_local `comună`, an oraș has type `town` and type_local `oraș`, and a municipiu has type `city` and type_local `municipiu`. Its parent_id is null. Villages (`village`, sat) and localities (`locality`) are level 3 and link to their UAT by parent_id. A seat village and its same-named commune are distinct entities, and the commune's population includes its villages', so do not add the two. Some seat villages have no row of their own yet, so leaving out `municipality` would drop that place too; the settlement filter keeps comune until v7 reviews their seats.

### France

France uses Insee's Code officiel géographique (COG 2026) for the current legal unit and its own code:

| Unit | `type` | `type_local` | `level` |
|---|---|---|---|
| Commune | `municipality` | `commune` | 4 |
| Commune déléguée | `section` | `commune déléguée` | 5 |
| Commune associée | `section` | `commune associée` | 5 |
| Arrondissement municipal | `section` | `arrondissement municipal` | 5 |
| Quartier | `section` | `quartier` | Parent's level + 1 |
| Inhabited named place | `locality` | `lieu-dit habité` | Parent's level + 1 |

The communes of Guadeloupe, Martinique, French Guiana and Réunion, which have their own country rows (GP, MQ, GF, RE), are `municipality / commune` with no level yet. Communes in overseas collectivities without departments and arrondissements, such as Nouméa in New Caledonia, stay unclassified until an overseas level model is documented.

A commune déléguée or associée links by `parent_id` to its COG `COMPARENT` commune where that commune has an independently proved CSC row. An unresolved parent remains null. A former commune keeps its own identity and population; a code reused by a successor does not transfer the successor's class or population.

IGN BD TOPO v3 `zone_d_habitation` supplies populated-place designations for places without their own government: `Lieu-dit habité` maps to `locality / lieu-dit habité`, and `Quartier` to `section / quartier`. Other natures stay unresolved. A match requires the same name after case, accent, hyphen, apostrophe and leading-article normalization, the stored point within 1 km of the feature, and no other same-name feature within 5 km. Its `insee_commune` must bind a CSC `municipality / commune / 4` by that row's own Wikidata P374 or exact COG LIBELLE in the same department. The place links to that row and is one level below it (level 5 under a commune). Missing communes may be added only after independent current COG identity, own Wikidata code, open point containment, population scope and duplicate checks; ambiguous identities remain held.

Sources: [Insee COG](https://www.insee.fr/fr/information/2560452), [IGN BD TOPO](https://www.data.gouv.fr/datasets/bd-topo-r) (Licence Ouverte / Open Licence 2.0), and literal own-item [Wikidata](https://www.wikidata.org/wiki/Wikidata:Licensing) claims and labels (CC0). The [France ledger](.github/fixes-docs/ledgers/fr_tld2_v6x.jsonl) records changed and held rows. French communes remain included by the settlement filter above.

### Brazil

BR rows carry `municipality / município / 2`, `section / distrito / 3`,
`section / bairro / 4` in the statutory model, and `locality / vila`, `povoado`, `núcleo urbano` or `outras localidades` at level 4.
The estado is level 1. A município has a null city `parent_id`; its state is recorded separately.
Distrito Federal has no municípios. Its verified regiões administrativas use the maintainer-selected
`administrative region / região administrativa / 2`, directly under DF (state_id 2017), with null city
`parent_id` and no `county_id`; Brasília row 10776 is unchanged. The new class is not added to the
settlement filter exclusion list: these RAs are the DF urban places and pass both SQL and JavaScript filters.
For Rio de Janeiro, rule 6 of ADMINISTRATIVE_STRUCTURE.md documents the urban-containment model:
its município row 14309 is level 2 and its official `section / bairro` rows are level 3 with parent_id 14309.
Their statutory RA membership remains separate evidence; bairros never receive the município total.
Other verified level-4 localities use their containing CSC distrito as parent when present, else null.
The [addition ledger](.github/fixes-docs/ledgers/br_add2_v6x.jsonl) records the 60 places the Brazil recall audit found
missing (GeoNames places of 1,000 or more people with no same-name CSC row within 5 km), each added or held. The
[remaining-register ledger](.github/fixes-docs/ledgers/br_rest_v6x.jsonl) then considers all 37 current GDF RAs: the 33
of LC 958/2019, Arapoanga and Água Quente (Laws 7.190/2022 and 7.191/2022), and Ponte Alta and 26 de Setembro (Laws
7.917/2026 and 7.918/2026). It adds 6 RAs with their own item and a contained point, and holds 6. Planaltina 13934 stays
`city`, with its identity and old population kept, because the row stores no Wikidata item, so it cannot be proved to be
the RA (an RA item, Q2577688, exists). 26 de Setembro and Ponte Alta have only bare Wikidata stubs with no class,
location or point. Sol Nascente/Pôr do Sol, Arniqueira and Água Quente have no open point inside them. Plano Piloto
stays represented by Brasília row 10776, unchanged.
New RAs have no population, because no reusable dated count for an RA was found.
Rio's register is the 165 bairros (codes 1-165) of IPP's Censo 2022 bairro base. 162 now have a row
(139 added by that ledger and 5 in its follow-up); Santa Teresa, Ilha de Guaratiba and Barra Olímpica are held.
The earlier IPSBairros indicator layer had 158 bairros plus a city-wide summary (code 999). Each new bairro has its
own contained open point and IPP's preliminary Censo 2022 count (CC BY 4.0) with population_year 2022;
no município total or polygon-derived point is used.
These classes require evidence for the place itself, rather than a population threshold or a generic settlement class.
For the [Brazil ledger](.github/fixes-docs/ledgers/br_tld_v6x.jsonl), a city row is bound to the município only through
a unique current IBGE name or live-item alias in the same estado, no existing CSC owner, its unchanged point strictly
inside the original municipal polygon, and a live município item's own P1585 (IBGE code).
A seat item's identifier is corrected to that município item as the same-place scalar correction; row ID,
population, coordinates and state remain unchanged. This rule is specific to this reviewed Brazil cohort.
Brasília/DF and Fernando de Noronha are municipal equivalents rather than municípios and remain held;
ambiguous names, points outside the named município and unsupported locality classes also remain held.
Sources: [IBGE DTB 2025](https://geoftp.ibge.gov.br/organizacao_do_territorio/estrutura_territorial/divisao_territorial/2025/DTB_2025.zip),
[IBGE Malha Municipal 2025](https://geoftp.ibge.gov.br/organizacao_do_territorio/malhas_territoriais/malhas_municipais/municipio_2025/Brasil/BR_Municipios_2025.zip),
under the CC BY 4.0 compatible boundary licence stated in the [technical note, printed page 9](https://biblioteca.ibge.gov.br/visualizacao/livros/liv102268.pdf),
and Wikidata structured facts (CC0). The [source sidecar](.github/fixes-docs/ledgers/br_tld_v6x.sources.json) records licences and capture hashes.


### Japan

Current MIC municipalities map 市 to `city / 市 / 2`, 町 to `town / 町 / 2`,
村 to `village / 村 / 2`, and Tokyo special wards to
`municipality / 特別区 / 2`. Prefecture is level 1; gun is not an
administrative tier. This restates
[FIX_1643_SUMMARY.md, Japan: municipalities (type, local type, level)](.github/fixes-docs/FIX_1643_SUMMARY.md#japan-municipalities-type-local-type-level).

The retained geographic district Rishiri Gun (`cities:64227`, `Q1134097`)
is a one-row exception: `county / 郡 / null`. It stays in the cities file
at its existing point, with no parent and no county-table counterpart.
This geographic class has no administrative depth.

The [jp_ident_v6x ledger](.github/fixes-docs/ledgers/jp_ident_v6x.jsonl)
also proves this geographic class individually for 17 existing rows:
`63217`, `63237`, `63240`, `63475`, `63634`, `63761`, `63987`, `63999`,
`64016`, `64207`, `64224`, `64275`, `64418`, `64626`, `64726`, `64754`
and `157043`. Each has its own geographic district item and named N03
district at its unchanged point. These rows likewise stay in cities as
`county / 郡 / null`, with no parent or county-table counterpart. A gun
suffix alone proves neither this identity nor an administrative level.

### Indonesia

Own kota units use `city / kota / 2`. A proved regency seat with no
administrative category of its own uses `town / ibu kota kabupaten / 3`.
Kabupaten and kota county records are level 2. A desa, kelurahan or
kecamatan cannot borrow its containing unit's class. These are the mappings in
[FIX_1643_SUMMARY.md, Indonesia: kabupaten and kota as counties, kota cities, seat towns](.github/fixes-docs/FIX_1643_SUMMARY.md#indonesia-kabupaten-and-kota-as-counties-kota-cities-seat-towns),
[Indonesia pass 2: regency rows by option (c)](.github/fixes-docs/FIX_1643_SUMMARY.md#indonesia-pass-2-regency-rows-by-option-c),
and [Indonesia pass 4: regency rows by the official seat register](.github/fixes-docs/FIX_1643_SUMMARY.md#indonesia-pass-4-regency-rows-by-the-official-seat-register).

### Nigeria

Own LGAs use `municipality / local government area / 2` and FCT area councils
use `municipality / area council / 2`, below their state. This restates
[FIX_1643_SUMMARY.md, Nigeria: LGAs and places typed; Wikidata ids repaired](.github/fixes-docs/FIX_1643_SUMMARY.md#nigeria-lgas-and-places-typed-wikidata-ids-repaired)
and [Nigeria pass 2: LGAs, area councils, towns and settlements](.github/fixes-docs/FIX_1643_SUMMARY.md#nigeria-pass-2-lgas-area-councils-towns-and-settlements).

## Indonesia: kecamatan counties and immediate parents

The Indonesia model also represents a needed kecamatan (or Papuan distrik) as a
county: `administrative district / kecamatan|distrik / 3`, with its own kabupaten
or kota county as `parent_id`. The province is level 1 and kabupaten/kota is level
2. Desa and kelurahan retain their own level-4 classes. Their `county_id` points
to the deepest proved represented district; their immediate parent is in counties,
so their city `parent_id` stays null. A proved cross-table parent is recorded in
the ledger and is never counted as a populated city-parent link.

The id_hier_v6x package adds only districts needed by proved existing children.
Each district has its own official code chain, CC0 own item/name/point and a point
inside its own unit. The exact codes are retained in the ledger, since county
records have no administrative-code field. Decree and BIG boundaries are checks;
CC0 structured claims and names supply new values. Unknown original keys are held.
A namesake town is never reinterpreted as its district. The accepted seat rule
remains the official seat decree, exactly one existing named town, and that town's
own named populated-place point inside its regency, with no conflicting own item.

## Russia: retained district territories

Seven retained cities-table keys (97523, 97863, 98593, 99099, 99658,
101211, 105883) represent their own district territories, not their seats.
Their own Wikidata P31 district class (CC0) maps to `county`; the keys,
points, items and relationships stay unchanged. Their null levels remain
unproved, with no depth exemption. Of the seven, only 101211 now has its
local class, `район`, from its own OKATO code in
[ru_build1_v6x.jsonl](.github/fixes-docs/ledgers/ru_build1_v6x.jsonl); the
other six local classes remain unproved. The same package gives 32 more
administrative district rows `county / район` in the same way. Unlike
Japan's geographic Rishiri Gun, Russian administrative districts do have
an administrative tier; null here records missing evidence, not no tier.
The existing settlement filter excludes `county`. The exact own-item
revisions and before/after rows are in
[ru_types_v6x.jsonl](.github/fixes-docs/ledgers/ru_types_v6x.jsonl).

## Democratic Republic of the Congo

Organic Law 08/016 of 7 October 2008, articles 3–4, 6, 46 and 66–68, and Organic Law 10/011 of 18 May 2010, articles 2–4, 16, 23 and 30, give the civil branches below. States retain the ISO province/city categories. A health zone or health area is not a civil tier. District/cité is the superseded nomenclature; a former cité needs its own current notification.

| Official category / branch | Dataset | `type / type_local / level` |
|---|---|---|
| Province; Kinshasa province-city | states | Preserve ISO province/city category; `province`/`ville` local term;1 |
| Ordinary ville directly under province | cities | `city / ville /2`; basic urban identity, no duplicate county required merely from COD ADM2 |
| Kinshasa's own province-city identity | cities, if separately retained and same scope proved | `city / ville /1`; do not insert a fictitious level2 ville between state and communes |
| Territoire under province | counties | `administrative district / territoire /2` |
| Commune under a ville | cities | `section / commune /3` (Kinshasa branch2); autonomy does not preclude section |
| Rural commune; secteur; chefferie under territoire | cities | `municipality / commune`, `/ secteur`, `/ chefferie`, all3 |
| Quartier; groupement incorporé under commune | cities | `section / quartier` or `/ groupement incorporé`, parent depth+1:usually4, Kinshasa3 |
| Groupement under secteur/chefferie; village under groupement | cities | `section / groupement /4`; `village / village /5`. A retained physical locality needs proof it is that village; otherwise its own lower branch must be established |

This package applies `city / ville / 2` to 30 independently bound existing villes, and `city / ville / 1` to the separately retained Kinshasa province-city identity. It adds the Zongo ville at level 2 and the Masina commune as `section / commune / 2` under Kinshasa city, with its immediate parent. It adds only 13 required territoires as `administrative district / territoire / 2` counties and links the 13 proved existing places. A basic ville is not duplicated as a county merely because COD-AB includes it in ADM2. The counties' own official source codes are retained in the ledger because the county schema has no code column.

The other 52 existing rows keep their classification fields. A territoire row is never replaced with its seat. Bondo and Mbanza-Ngungu have unresolved territory/seat scope conflicts. Rural classes and depths are not inferred from GeoNames PPL/PPLA, population, capital status, generic Wikidata town/city classes or health-source Village/Avenue labels. No rural commune, secteur, chefferie, quartier, groupement or village class is assigned by this package. Commune autonomy does not preclude section. No absent-parent or urban-containment exception is introduced.

Sources: [Organic Law 08/016](https://www.relation-parlement.gouv.cd/uploads/textes/68f8f48941e2d_Loi%20organique%20n%C2%B0%2008-016%20du%2007%20octobre%202008%20portant%20composition%2C%20organisation%20et%20fonctionnement%20des%20Entit%C3%A9s%20Territoriales%20D%C3%A9centralis%C3%A9es%20et%20leurs%20rapports%20avec%20l%27Etat%20et%20les%20Provinces%20VF.pdf), [Organic Law 10/011](https://www.leganet.be/Legislation/Droit%20Public/Administration.ter/Loi.10.011.18.05.2010.pdf), [2023 Gazette, Law 23/025, Annex I.2 and II.2](https://www.ceni.cd/sites/default/files/2023-10/J.O.%20n%C2%B0%20sp%C3%A9cial%20du%2024%20juin%202023_REPARTITION%20DES%20SIEGES.pdf), [COD-AB, 26 November 2026](https://data.humdata.org/dataset/cod-ab-cod). The unchanged 26-state ISO crosswalk and per-field evidence are retained in `.github/fixes-docs/ledgers/cd_model_v6x.jsonl` and its source registry.

Named-licence value admission: own Wikidata structured claims and labels (CC0) supply each admitted civil class and the new native/parent values. Own official-city P31 Q117214267, through its explicit second-level class Q12357832, supplies ordinary ville depth. Kinshasa's own P31 Q10864048 supplies depth 1; its own largest-city class supplies city/ville. Masina's own commune class Q117209621 and P131 Kinshasa supply its class and immediate parent, hence depth 2. Each county's own territoire P31 Q7703797 supplies administrative district/territoire; its own coded COD-AB level attribute supplies depth 2. Under the 16 Dec category-source rule, official laws, Gazette provisions and category lists may supply class facts row by row. They supply no name, point or population. The 134 affected fields on 46 rows are rebound without changing any value; no affected field is held.

## Poland: recall closure and published gmina parents

Adds nine villages, twelve Gdańsk districts, five Wrocław osiedla and twelve distinct gminas. Links 23 existing children to their whole-gmina parents. Districts and osiedla use section at level 3 beneath their city. Gminas use municipality at level 3; villages use village at level 4. Published own points only. Twelve Gdańsk 2018 counts use Creative Commons Attribution (CC BY), version unspecified. Twelve whole-gmina GUS counts refer to 30 June 2026. Other new populations stay empty. Existing P405 and L/D70 exceptions are unchanged. Evidence: `.github/fixes-docs/ledgers/pl_close_v6x.jsonl` and `.sources.json`.

## Bangladesh: identity and upazila model (16 December 2026)


Legal sources: [Constitution,arts.59–60](https://bdlaws.minlaw.gov.bd/act-367.html); [Upazila Parishad Act1998](https://bdlaws.minlaw.gov.bd/act-details-827.html); [Local Government(Paurashava) Act2009,ss.2–6 and ward provisions](https://bdlaws.minlaw.gov.bd/act-details-1024.html); [City Corporation Act2009,s.3(7),s.3A and ward provisions](https://bdlaws.minlaw.gov.bd/act-print-1026.html?lang=bn); [Union Parishad Act2009,ss.2–4](https://bdlaws.minlaw.gov.bd/act-details-1027.html). These official texts establish administrative units and distinguish municipality, corporation, union and electoral wards. **No named open redistribution licence for these website editions was established.** Use them for legal/category facts and notifications, as the accepted Pakistan model does; get names/points/codes for bulk copying from an actual openly licensed edition. Do not call every government publication public domain or borrow the COD grant for a BBS report.

| Official category / branch | Dataset | Proposed `type / type_local / level` |
|---|---|---|
| বিভাগ / division; জেলা / district | states | Existing ISO units, levels 1 and 2, with state parent links preserved |
| উপজেলা / upazila, where intermediate | counties | `administrative district / উপজেলা /3`; police thana is not automatically an equivalent civil tier |
| সিটি কর্পোরেশন / city corporation | cities | `municipality / সিটি কর্পোরেশন /3` on the direct-district branch; a separate physical city is `city` only after distinct own-place proof |
| পৌরসভা / paurashava | cities | `municipality / পৌরসভা /3` if directly below district; level 4 **only if the applicable official administrative concordance proves an intervening upazila**, not merely point overlap. No uniform branch is admitted from current files |
| ইউনিয়ন / union local-government unit | cities | `municipality / ইউনিয়ন /4` below upazila; use the exact national register's spelling/category |
| Urban ward, ওয়ার্ড; named মহল্লা where separately bound | cities | `section / ওয়ার্ড` one below its corporation/paurashava; a mahalla one below its own proved immediate ward/urban parent, never from the name alone |
| Rural গ্রাম / village, or a separately designated locality | cities | `village / গ্রাম` below its proved union/administrative branch; normally level 5 on a direct union→village chain. The Union Act's section 9 electoral wards are not, by themselves, proof of another civil tier for every village. A rural locality without its own class/chain remains held |

These are proposed branch rules; the two urban municipality variants need the official jurisdictional concordance before row assignment. Do not manufacture “urban locality” as a local official term. Statistical mouzas, police thanas, reserved-seat wards and city-corporation boundaries must be distinguished from civil hierarchy. Dhaka physical city, the former corporation and Dhaka North/South corporations are different scopes; s.3A is not a direction to relabel a city key as one corporation.


This package implements five upazila counties and five containing-county links. No city class or depth is admitted without the separate own-identity and official branch proof. District-versus-seat holds remain explicit. See [.github/fixes-docs/ledgers/bd_model_v6x.jsonl](.github/fixes-docs/ledgers/bd_model_v6x.jsonl).

## China cn_classes category register

The cn_classes_v6x ledger retains existing territorial identities. Exact own and parent code/name bindings are checked against MCA’s official 2023 county-and-above list. Prefecture and county city categories use `市`; statutory urban districts use `区`. Other own local categories retain their attested terms. Depth follows the China model above. Own county counterparts are permitted; otherwise the deepest proved represented county is used. Parent links require the immediate represented city-table unit and adjacent depth. Deferred components remain held.

Township values and links rest on the third-party uiwjs/province-city-china mirror of MCA’s tree at a708f0df0ebdb68f09f5fcf6345367f7d5e9a7dc. The mirror alone does not supply independent own category proof. All 213 township candidates remain held in this package. No category is filled from a name suffix or a seat role.

## United Kingdom: parish settlements and named urban parts

From `TYPE_FIELD.md:405–409`:

> ### United Kingdom (Scotland)
>
> A Scottish NRS locality (own S19 code) sits at level 3: Scotland (level 1), council area (level 2), locality
> (level 3). Historic parishes are not a current tier, so they do not add a level. Only the level changes; type and
> links are kept, and village status is not inferred from the locality code.

From `FIX_1643_SUMMARY.md:88376–88393`:

> - **164 counties** in the new `contributions/counties/GB.json` (ids 7966–8129): every two-tier district in England,
>   92 non-metropolitan districts and 72 boroughs, `administrative district` at level 3 under their county (England
>   1, county 2), from the ONS Register of Geographic Codes (E07 codes). Unitary authorities, metropolitan districts,
>   London boroughs, Welsh principal areas, Scottish council areas and Northern Ireland districts are already ISO states.
> - **1509 places typed**, each through its own Wikidata item's GSS code (P836) for its civil parish or community, the
>   current register name and parent district, and its point inside that parish:
>   - 9 `city` on the government list of places with city status (Bangor, Chichester, Ely, Hereford, Lichfield, Ripon, Salisbury, Truro, Wells; Bangor is Bangor in
>     Gwynedd);
>   - 512 `town`, parishes or Welsh communities whose council is a town council;
>   - 988 `village`, civil parishes (932, `type_local` civil parish) and Welsh communities (56, `type_local`
>     community) whose council is a parish, community or village council or a parish meeting (Marr).
>
>   Each parish's council style is taken from its district's official directory of parish and town councils
>   (ModernGov and council lists), the council's own site or another official mention, with the council name kept as
>   evidence; the first review found town councils typed village (Borough Green, Costessey, Meltham ...), so every one
>   was checked. (Valley and Wick are Welsh community councils; Crickhowell's town council is in the Powys directory.)
>   Level 4 in a two-tier district (736, linked by `county_id`: 736), level 3 in a unitary area (773).

From `FIX_1643_SUMMARY.md:100761–100770`:

> **697 records typed** from the official statistical place layers, each by its own item's code or exact name with its
> point inside the layer's polygon and not inside a live civil parish or Welsh community: ONS Built-up Areas 2022 for
> England and Wales, and 22 built-up area sub-divisions from the 2011 edition; NRS Settlements and Localities 2020 for
> Scotland; NISRA settlements 2015 for Northern Ireland. A built-up area or settlement is a town or village by the
> layer's own size classification, a locality or sub-division inside a larger place is a section with `parent_id` to that
> place's record (21 links), and places with city status by letters patent are cities (the Cabinet Office list).
> 119 link to their district's county record. The review moved 303 records whose point lies in a live parish (259 in
> England) or a Welsh town or community council (44, e.g. Beaumaris, Builth Wells, Llanrwst) back to held, for a
> council-style round: their council's style decides their type.

From `FIX_1643_SUMMARY.md:108552–108557`:

> **340 records typed** by their council's official style: 322 the parish's main settlement or the whole parish (name
> match with the council, point inside the parish by the ONS boundary), and 18 smaller settlements linked as sections: a town council `town / town`, a parish council
> `village / parish`, a Welsh community council `village / community`, a parish meeting without a council `village /
> parish meeting`; a smaller place inside a parish is a `section` (no official local term, so no type_local) with
> `parent_id` to the parish's record (18 links).
> 161 link to their district's county record. Level is one below the unit directly above.


These are the accepted source-specific conventions. A parish's principal named settlement may follow its independently verified council style. This does not establish an exclusive parish population scope. A smaller settlement uses a proved represented parish or community parent, with level exactly one below it; an own parish code on a mixed settlement item alone is insufficient proof of that parent's scope.

For Liverpool (city row 50337, level 3) and Derby (city row 49269, level 3), the exact new named urban parts in gb_recall2_v6x use ADMINISTRATIVE_STRUCTURE rule 6. Their city publishes them as parts of itself. They are sections at level 4 with that city's row as parent. This is the per-city urban-containment exception to statutory depth, not a new nationwide neighbourhood tier. The city's service neighbourhoods and electoral wards are independent geographies; none of their boundaries or counts is substituted for the own named place. Current official parish records confirm that neither authority has a live parish. No official local term is imported for these parts.

A built-up-area class is usable only outside live civil parishes and Welsh communities and only with the own statistical scope. A point district cannot replace the complete multi-district relation of a BUA. Scottish localities keep the accepted S19 level-3 convention; historic parishes add no tier.

## Japan name corrections (jp_names_fix_v6x)

I retain the existing class, local type, level and hierarchy for every row. English name normalization and official MIC native names do not reclassify an entity. I hold unproved identities and leave geographic districts unchanged. The ledger records every changed field and every native audit hold.

## Germany parent routes: Bremen-Nord

I add the statutory Bremen-Nord Stadtbezirk at level 3 under Bremen city at level 2. Burglesum and Vegesack retain their own Stadtteil class and level 4 and link to Nord. The official division regulation and municipal centre plan establish this intervening tier. The ledger de_h_finish_v6x retains all 55 route adjudications, including 53 holds.

## DR Congo: four individual legal classes

Uvira (17290), Kasaji (153949) and Kipushi (164530) are `city / ville / 2`. Kambove (164531) is `municipality / commune / 3`, retaining territory county 14210. Decrees 13/029 and 13/020, current individual provincial confirmations, the signed Kipushi ministerial order of 22 May 2026 and the CENI commune list supply individual class facts. Organic Law 10/011 article 2 supplies the complete branches. The new `cd_close_v6x` ledger and registry cover all four edits, 48 existing class holds and 34 frozen recall holds. L and D rise from 33/85 to 37/85. No rows are added; points, populations and CD-P83 remain unchanged. Masina has retained population statements for 1984 and 2004; the latest is pre-2010, so its population hold remains.

## Japan named town areas: jp_recall3_v6x

I add 82 distinct named places on their own ABR composite town IDs, complete official names and prefectures, with GeoNames CC BY 4.0 points inside their same-named 2020 census small areas. I add 7 sections and 75 localities. No existing row or ledger changes.

For the 7 sections only, I apply Local Autonomy Act [article 260](https://laws.e-gov.go.jp/api/1/lawdata/322AC0000000067). Each literal ABR record has machiaza_type 1 and status_flg 1. The Digital Agency [official category list](https://www.digital.go.jp/policies/base_registry_address/csv-format-change/summary) names category 1 `大字・町`; the retained snapshot's status 1 means a town or aza under the Act. I copy that exact category, without guessing 大字 versus 町 from a suffix. Each has a proved immediate level-2 municipality row, so I use `section / 大字・町 / 3` and its parent_id. The ledger records each full ABR record and parent. This applies only to these seven rows, not all Japan town areas. Where the immediate parent is unproved or unrepresented, I use locality with empty type_local, level and parent_id. I do not skip a ward.

I fill 59 exact unique named 2020 census table-2 populations. I leave other population fields empty, including ambiguous splits and combined/suppressed scopes. I bind 5 own Wikidata items by exact native name, own-area point and official municipal ancestry in the same prefecture. Missing optional fields do not hold an identity.

Frozen recall rises from 1102/1,947 to 1184/1,947. All 1102 prior pairs remain. The source registry retains exactly the cited evidence; row_gate_impacts.json records each new row's W/P/L/D/H numerator, denominator and percentage-point effect. No passing sweep11 gate falls below its mark. Rollback removes these additions, this new ledger/registry and these documentation sections.

I pin `jp_recall3_v6x.sources.json` to SHA-256 `43e4c1bcde6abb99e0607cc762dd82c3e210dd0791da4f20b5bc90d66b93d98c`. Source bodies and terms remain in `runs/specs/top15/jp_recall3_fix/`.

## Egypt: proposed civil units and urban parts (16 December plan)


The county, village, hayy and shiyakha branches below are proposals from the 16 December plan and are not yet applied. This package applies only the city category on 65 rows (51 existing rows and 14 additions); complete legal depths remain held.

Legal source: Local Administration Law43/1979,art.1, including the official [Law50/1981 replacement text](https://media.mof.gov.eg/mof-prd/217_3d873503c3.pdf) published in the Official Gazette25 June1981. It names governorates,marakiz,cities,ahya and villages and permits a governorate to be one city. The [original Gazette scan catalogued here](https://manshurat.org/node/13261) is a primary legal text hosted by a legal archive, not an open licence for that archive's prose. Check later amendments and unit-creation decisions. [IP Law82/2002,art.141](https://www.wipo.int/wipolex/en/legislation/details/22066) excludes official documents, including laws/regulations/decisions, from copyright: statutory legal-text basis, not a general CAPMAS licence. Qism/shiyakha statistical/police classifications require the applicable official CAPMAS/MOI codebook or creation decision; **Law43 does not, by itself, declare every qism a municipal hayy**.

| Official category / branch | Dataset | Proposed `type / type_local / level` |
|---|---|---|
| Governorate / محافظة | states | ISO governorate1 |
| Rural markaz / مركز | counties | `administrative district / مركز /2` |
| Nonmunicipal qism / قسم | counties | `administrative district / قسم`, usually2; only where the own official codebook establishes that intermediate scope; not inferred from transliteration “district” |
| Basic city / مدينة directly under governorate; under markaz | cities | `city / مدينة /2` direct;3 under a verified markaz. Do not replace a markaz key with its seat |
| Exact one-city governorate counterpart | cities, only if own equal scope proved | `city / مدينة /1`; never infer this for the physical/metro Cairo or Alexandria item from a same-name governorate total |
| Basic village local unit / قرية; separate dependent village | cities | `municipality / قرية /3` below markaz for the governing unit; physical `village / قرية` at its own proven depth. A subordinate village/hamlet gets its own branch, not the whole local-unit identity |
| Municipal urban hayy / حي | cities | `section / حي`, one below its own verified municipal city, or official direct-governorate branch2 with cross-table parent. Where Law43's one-city-governorate scope is proved, its city's equivalent branch is1→2 |
| Statistical shiyakha / شياخة under qism | cities | `section / شياخة /3` on the governorate→qism→shiyakha branch, county parent; add a different depth only with an actually proved intervening unit |
| Named nonstatutory urban neighbourhood | cities | `section /` officially attested own neighbourhood term; parent and depth remain held unless legal ancestry or a separately documented city urban-containment model proves them |

The model keeps basic municipalities out of counties while allowing nonmunicipal markaz/qism units. It does **not** equate qism,hayy,shiyakha,urban locality or metro area. New-town authorities under [Law59/1979](https://manshurat.org/node/251) require their own current creation/boundary/attachment decisions, not a generic markaz parent. Like France and the Philippines, a section may be a statutory governed unit; it need not be an informal suburb.


Applied scope: this package admits only the own-category facts and genuine own-place additions listed in `eg_model_v6x.jsonl`. A branch in this table is a constraint, not evidence that a particular row follows it. No one-city-governorate equivalence or urban-containment exception is adopted. No qism is treated as a municipal hayy. Unproved depths, intervening counties and eight section parents remain held. Population remains open.

## Ethiopia: regional model research (et_model_v6x)

This package records the plan's regional model and row-specific holds. **Only the two chartered whole-city classifications are adopted.** All 180 identities, including the 34 stored zone rows, are preserved. Addis Ababa (38587) and Dire Dawa (38622) become `city / ከተማ / 1`; 178 existing classifications remain held. No county placement, county row or structural H correction is adopted. No zone is reinterpreted as its seat. The following table is a proposed branch crosswalk, not a certification of those rows.

| Official category / branch | Dataset | Proposed `type / type_local / level` |
|---|---|---|
| Regional state; Addis/Dire Dawa administration | states | Preserve current national/ISO exception categories, local official term such as ክልል, 1; “Contested” is never a fifteenth state |
| Zone / ዞን under a region | counties | `administrative district / ዞን / 2`; local official language may require another term |
| Nonmunicipal woreda / ወረዳ under zone | counties | `administrative district / ወረዳ / 3`; special/direct-region woreda 2 when its own legal instrument proves the skipped zone |
| Incorporated urban town/city administration | cities | `municipality /` exact regional official urban-administration category; 3 below zone or 2 directly below region. A physical town is separately `city`, `town` or `locality` only when its own class/chain is proved |
| Rural kebele basic local unit | cities | `municipality / ቀበሌ / 4` on region→zone→nonmunicipal-woreda→kebele branch; 3 after a direct-region woreda. This is a proposed basic-unit placement requiring the region's operative constitution/code binding |
| Urban kebele / ward; sub-city | cities | `section /` exact official term; one below its verified immediate municipality/sub-city, not all at 4 |
| Addis whole city / sub-city / lowest urban unit | cities | Whole city `city / ከተማ / 1` only for the chartered scope; sub-city `section / ክፍለ ከተማ / 2`; lowest unit 3 only from operative law. The 2003 charter says kebele; current woreda terminology/changes need later instruments, not an automatic substitution |
| Dire Dawa whole city / qebele | cities | Charter whole city 1; charter qebele `section /` own official term, 2; later changes/urban versus rural scope must be checked |
| Physical settlement inside a rural basic unit | cities | Own proved `city`, `town`, `village` or `locality`, one below that actual unit; no countrywide depth inferred from a PPL record |


Oromia requires the revised regional Constitution art. 45 and zone/district/kebele chapters (arts. 70 onward), with its express power to establish other structures. Urban Proclamations 65/2003 and 116/2006 are repealed by 195/2015; no old urban category is applied here. Addis Ababa requires Charter 361/2003 and amendments 408/2004 and 1094/2018; 311/2003 is not used. Dire Dawa requires Charter 416/2004 and current urban/rural scope. Harari uses its own regional constitution; neither the Oromia chain nor a uniform town depth is imposed. Sidama, South West, South and Central Ethiopia require their own operative constitutions and the 2023 state-reform concordance; pre-SNNPR scope is not current proof. Contested ET99 creates no state.

The federal 1995 Gazette articles 49–52 are historical numbering. The retained December 2026 amendment transcription maps old 49 to consolidated 48 and old 50–52 to 49–51, and inserts a new local-administration provision after old 50(4). The original amendment scan pages 6, 7 and 22 were visually checked against the 1995 text and the separate transcription: old 49 becomes consolidated 48; old 50–52 become 49–51. Old 49 gains the federal-city title and Dire Dawa provisions; old 50 gains a new paragraph 5 supporting region-specific local administrations. This does not impose a universal zone/woreda/town chain. The whole-city classifications use their own charter scope, reaffirmed by the 2023 executive laws; lower urban tiers remain held. The separate transcription is not used as an authenticated consolidated Gazette.

Legal-text sources: [Federal Constitution](https://fjli.gov.et/Tedocs/E83/C/PROCLAMATION%20OF%20THE%20CONSTITUTION%20OF%20THE%20FEDERAL%20DEMOCRATIC%20REPUBLIC%20OF%20ETHIOPIA.pdf), [official regional/charter index](https://fjli.gov.et/Tedocs/E83C.php), [Oromia 195/2015](https://bssco.gov.et/seera/labsii/Labsii%20lak%20195%20bara%202008.pdf), [December amendment scan](https://newbusinessethiopia.com/wp-content/uploads/2026/12/Ethiopia-Constitutional_Amendment_Dec3-2026.pdf). The source registry `et_model_v6x.sources.json` records each cited source's URL, size, SHA-256 and licence; the source bodies are kept outside this repository. Copyright Proclamation 410/2004 art. 5(b) covers official legal texts, not ESS tables or geometry.

Ethiopia's parent-link gate stays at 0 of 7. This package sets none of those seven links, and the ledger does not list them separately. A future positive structural decision requires the actual immediate unit and county chain with an own open point, not the absence of a municipal row. No current city link or scope is inferred from a zone item.

## Ethiopia: independent statistical town categories and Sheka and Gedeo zones (et_finish3_v6x)

I distinguish a statistical settlement category from municipal incorporation. The Ethiopia regional model above and the plan section “ET — proposed regional variants and county-table resolution” apply. The exact per-field bars are retained in the accompanying ledger decisions: an own legal/category record or documented official statistical/settlement class with an independent same-scope binding can prove type and local type; only an entire current official branch can prove depth.

106 existing physical settlements use the ESS July2023 Town column after exact original GeoNames name/alias and independent own-place and category corroboration. Korem (38669) and Alamata (164686) lie in archived COD ADM1 ET99 (Contested), rather than their stored Tigray state; both retain their contested-state hold. They use town / ከተማ; the bilingual urban legal text supplies terminology only, not incorporation. Their levels remain unresolved. Abomsa is rejected: its stored native is generic petition text and the roster town is in a different state. The three previously reviewed territorial classifications and two own-item fills are retained without converting a territory into its seat.

Sheka Zone is added in counties at administrative district / ዞን /2. Southwest Constitution articles47(1)(c),86(1) and the own current five-member roster bind the original COD-AB ET1101 extent; Tepi/town is only a descriptor variant. Its point is its own GeoNames11750820 ADM2 point strictly inside the valid original polygon. Tippi links to this county with a conservative clearance of at least2km. Gedeo county18501 uses its own GN7670732 ADM2 point and complete13-member own roster; Bule town is explicitly internal to Bule woreda. South Ethiopia Constitution English45(1)(C),46(1) and Amharic83(1) prove the full region-to-zone branch. Irgachefe links with2168.95m clearance; Dila is rejected at784.61m. The historical cities key remains unchanged in identity; no redirect or table move is performed. Wolayita, Jimma and Metekel are withheld for current scope conflicts; containment does not cure them.

20 missing towns use their own item and linked own article names/native spellings, exact GN code, own licensed point and current state boundary, with duplicate checks. No addition needs P1705 or a complete depth chain; no population is copied. Raw H stays0/7; no absence waiver is adopted. Population and unresolved dossiers remain open.

[Official regional legal index](https://fjli.gov.et/Tedocs/E83C.php); [Sheka current roster](https://en.wikipedia.org/wiki/Sheka_Zone). The source registry records URL, retrieval time, status, size, SHA-256 and licence; retained source files remain outside the repository.
