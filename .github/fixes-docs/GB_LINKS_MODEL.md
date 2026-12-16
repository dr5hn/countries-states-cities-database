# Britain: accepted local scope and hierarchy proof

These are the exact accepted conventions. The cohort counts below describe historical builds, not current coverage. They do not establish exclusive parish scope for Hemsworth 49899, whose merged hold stays in force.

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

These historical cohort totals are the proof of the accepted conventions, not the current coverage totals. In particular, they do not turn every modern mixed settlement/parish item into a parish. The later pinned `gb_followup_v6x.jsonl` keeps Hemsworth unresolved and clears Fitzwilliam's unsupported link.
