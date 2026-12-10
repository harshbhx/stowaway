# data

| Path | What | Size |
| --- | --- | --- |
| `stowaway.rl` | The full graph: every first record up to 2023, routes for every capsule year, GBIF evidence, common names, all indexes | 7.6 MB |
| `gbif/` | Cached GBIF occurrence counts by country (`occurrences_by_country.csv`), the species asked about (`checked.txt`), common names (`common_names.csv`) and what was fetched when (`FETCHED.json`) | 3 MB |
| `capsules/1980.rl` … `2010.rl` | Sealed capsules: only records up to that year and its routes, nothing after. Agents forecast from these. | 3 to 4 MB each |
| `BUILD.json` | Node and relationship counts and the SHA-256 of every store | |

Open any of them with the Relate CLI, read-only:

```sh
relate -d data/stowaway.rl --read-only "MATCH (t:Taxon)-[r:RECORDED_IN]->(p:Region {name: 'United Kingdom'}) RETURN t.name, r.year ORDER BY r.year DESC LIMIT 5"
```

Rebuild everything from the source with `stowaway build` (see the root README). `raw/` holds the downloads and is not committed.

## Source and licence

The first records come from FirstRecords v4.0: Seebens, H. & Renard Truong, T. (2026), *FirstRecords: A global dataset of first records of non-native species*, Zenodo, [doi:10.5281/zenodo.18759840](https://doi.org/10.5281/zenodo.18759840), licensed [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The stores in this folder are adapted from it: records with no place, no species, marked absent or of low confidence were dropped, and only the earliest year per species and place is kept. Routes, capsules and indexes are our additions. The stores are shared under the same CC BY 4.0 licence; please credit the dataset authors.

Present-day evidence and common names come from GBIF: GBIF.org (December 2026), GBIF Occurrence Search (record counts by country) and species vernacular names, [gbif.org](https://www.gbif.org). They are in the full store only, never in a sealed capsule.

Place coordinates come from [Natural Earth](https://www.naturalearthdata.com) (public domain), except 16 islands placed by hand at approximate centroids (`coordSource` says which).
