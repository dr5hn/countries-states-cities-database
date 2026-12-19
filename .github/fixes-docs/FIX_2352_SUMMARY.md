# Nepal urban municipalities

Nepal's official urban roster contains 293 local governments: 6 metropolitan cities, 11 sub-metropolitan cities and 276 municipalities. This correction adds 190 rows with IDs 218000–218189 and fills the local category on 22 existing rows. The ledger holds 81 units with individual reasons. All 77 district rows remain unchanged.

Every row with type_local नगरपालिका uses type municipality. Metropolitan and sub-metropolitan rows use city with महानगरपालिका and उपमहानगरपालिका respectively. Nine existing legacy types are corrected. No level, parent or county is inferred.

English names follow each municipality's own English Wikipedia title, or its own English Wikidata label where no article exists. Trailing geographical and type qualifiers are removed unless the bare name collides with another row in the same state, including a district. Ramechhap, Ramechhap retains its full article title because district row 79735 already uses Ramechhap. Translation changes use only the same item's own labels in that language.

Six distinct GeoNames municipal features replace the shared points for Kankai, Birtamod, Karjanha, Kalyanpur, Shahidnagar and Bideha. Every replacement lies inside its own original municipal boundary. Other additions use their own Wikidata P625 and district containment. Coordinates have eight decimal places; the timezone is Asia/Kathmandu. Existing points are preserved.

The ministry supplies identity and official category. Wikidata supplies CC0 structured values; GeoNames supplies the six municipal points under CC BY 4.0. OCHA FISS Nepal COD-AB v01 boundaries, valid 14 March 2024, are used only to check containment under CC BY-IGO 3.0. No population is added.

The package records 22 classification events for existing rows. Added rows have no migration events. Per-unit decisions and evidence references are in [the ledger](ledgers/np_cities_v6x.jsonl) and [source registry](ledgers/np_cities_v6x.sources.json).

Sources: [official ministry roster](https://mofaga.gov.np/local-contact), [GeoNames data and licence](https://download.geonames.org/export/dump/), and [Nepal administrative boundaries](https://data.humdata.org/api/3/action/package_show?id=cod-ab-npl).
