"""The GRIIS check: finding the checklists, mapping them to places, matching taxa by accepted GBIF key, and the committed file.
No network: every fetcher here is fake."""
import json

from stowaway import config as C, griis as G

REGIONS = [{"id": 25, "name": "Belgium", "iso2": "BE"}, {"id": 80, "name": "Spain", "iso2": "ES"}, {"id": 79, "name": "Canary Islands", "iso2": "ES"},
           {"id": 255, "name": "Hawaii", "iso2": "US"}, {"id": 256, "name": "United States of America", "iso2": "US"}, {"id": 66, "name": "Czech Republic", "iso2": "CZ"},
           {"id": 261, "name": "Virgin Islands (British)", "iso2": "VG"}, {"id": 74, "name": "Galapagos", "iso2": "EC"}]


def cl(title, key="k", modified="2025-01-01"):
    return {"key": key + title, "title": title, "part": G.country_part(title), "doi": "10.1/x", "modified": modified}


def test_country_part_reads_the_title_variants_and_skips_the_other_checklists():
    assert G.country_part("Global Register of Introduced and Invasive Species - Belgium") == "Belgium"
    assert G.country_part("Global Register of Introduced and Invasive Species-Samoa") == "Samoa"
    assert G.country_part("Global Register of Introduced and Invasive Species GRIIS - Luxembourg") == "Luxembourg"
    assert G.country_part("GRIIS Checklist of Introduced and Invasive Species - Ecuador") == "Ecuador"
    assert G.country_part("Global Register of Invasive and Introduced Species - Norway") == "Norway"
    assert G.country_part("Global Invasive Species Database") is None
    assert G.country_part("Wadden Sea checklist") is None


def test_list_checklists_pages_and_skips_protected_areas(tmp_path):
    pages = {0: {"endOfRecords": False, "results": [
                {"key": "a", "title": "Global Register of Introduced and Invasive Species - Belgium", "doi": "10.15468/xoidmd", "modified": "2025-12-29", "nameUsagesCount": 7035},
                {"key": "b", "title": "Protected Areas - Global Register of Introduced and Invasive Species - Kruger National Park, South Africa"}]},
             200: {"endOfRecords": True, "results": [{"key": "c", "title": "Global Register of Introduced and Invasive Species - Spain"}]}}
    calls = []

    def get(url):
        calls.append(url)
        return pages[int(url.split("offset=")[1])]

    found, skipped = G.list_checklists(get, tmp_path)
    assert [c["part"] for c in found] == ["Belgium", "Spain"] and len(skipped) == 1
    assert found[0]["doi"] == "10.15468/xoidmd" and "publishingOrg" in calls[0] and "type=CHECKLIST" in calls[0]
    n = len(calls)
    G.list_checklists(lambda u: 1 / 0, tmp_path)   # second run reads the cache: no network
    assert n == 2


def test_mapping_names_aliases_and_what_stays_unmapped():
    titles = ["Belgium", "Czechia", "Hawaii, United States (ver.2.0, 2022)", "United States (Contiguous) (ver.2.0, 2022)", "Virgin Islands, British",
              "Gal�pagos Islands, Ecuador", "Tenerife, Islas Canarias, Spain", "Ujae Atoll, Marshall Islands", "Spain"]
    mapped, unmapped = G.map_checklists([cl("Global Register of Introduced and Invasive Species - " + t) for t in titles], REGIONS)
    assert sorted(mapped) == [25, 66, 74, 80, 255, 256, 261]
    assert sorted(u["title"].rsplit(" - ", 1)[1] for u in unmapped) == ["Tenerife, Islas Canarias, Spain", "Ujae Atoll, Marshall Islands"]


def test_match_uses_the_nub_key_species_only_and_the_binomial_of_a_subspecies():
    ours = {100: [1], 200: [2]}
    by_name = {"quercus rubra": [3], "ambiguous name": [4, 5]}
    usages = [[100, "SPECIES", "ACCEPTED", "A"], [None, "SPECIES", "ACCEPTED", "no key"], [999, "GENUS", "ACCEPTED", "g"],
              [998, "SUBSPECIES", "ACCEPTED", "Quercus rubra subsp. borealis"], [997, "VARIETY", "ACCEPTED", "Ambiguous name var. x"], [200, "FAMILY", "ACCEPTED", "f"]]
    ids, n, below = G.match_taxa(usages, ours, by_name)
    assert ids == {1, 3} and n == 4 and below == 1   # genus and family usages never count; an ambiguous binomial is not guessed
    assert G.match_taxa(usages, ours)[0] == {1}      # without names, subspecies are skipped
    assert G.binomial("Quercus rubra L. subsp. x") == "quercus rubra" and G.binomial("Quercus") is None


def test_accepted_keys_use_the_correction_for_synonym_keys():
    taxa = [{"id": 1, "gbif": "10"}, {"id": 2, "gbif": "20"}]
    assert G.accepted_keys(taxa, {"1": ["10", "11"]}) == {11: [1], 20: [2]}


def test_build_one_checklist_per_place_counts_and_failures():
    taxa = [{"id": 1, "gbif": "10"}, {"id": 2, "gbif": "20"}, {"id": 3, "gbif": "30", "checked": False}]
    cls = [cl("Global Register of Introduced and Invasive Species - Belgium", "old", "2024-01-01"), cl("Global Register of Introduced and Invasive Species - Belgium", "new", "2025-01-01"),
           cl("Global Register of Introduced and Invasive Species - Spain"), cl("Global Register of Introduced and Invasive Species - Tenerife, Islas Canarias, Spain")]
    data = {cls[1]["key"]: ([[11, "SPECIES", "ACCEPTED", "x"], [20, "SPECIES", "ACCEPTED", "y"], [30, "SPECIES", "ACCEPTED", "z"]], "2026-12-09T10:00:00Z"), cls[2]["key"]: None}
    doc, rep = G.build(cls, REGIONS, taxa, {"1": ["10", "11"]}, lambda u: None, taxa_fetch=data.get)
    assert doc["places"]["25"]["dataset"] == cls[1]["key"] and doc["places"]["25"]["ids"] == [1, 2] and doc["places"]["25"]["matched"] == 3   # taxon 3 was never asked about: not listable
    assert doc["places"]["25"]["fetchedAt"] == "2026-12-09T10:00:00Z" and "80" not in doc["places"]
    assert rep["failed"] == [cls[2]["key"]] and len(doc["unmapped"]) == 1
    assert doc["counts"]["placesMapped"] == 1 and doc["counts"]["extraChecklistsForMappedPlaces"] == 1 and doc["counts"]["speciesPlacePairs"] == 2


def test_beyond_gbif_counts_only_the_pairs_gbif_did_not_set_aside():
    doc = {"places": {"25": {"ids": [1, 2, 3]}, "80": {"ids": [1]}}}
    assert G.beyond_gbif(doc, {(1, 25), (3, 25)}) == {"all": 2, "25": 1, "80": 1}


def test_committed_griis_file_shape_and_belgium():
    doc = json.loads((C.RESULTS / "griis.json").read_text(encoding="utf-8"))
    c = doc["counts"]
    assert c["placesMapped"] == len(doc["places"]) > 100 and c["checklistsUnmapped"] == len(doc["unmapped"]) and c["checklistsFailed"] == 0
    assert c["speciesPlacePairs"] == sum(len(v["ids"]) for v in doc["places"].values()) == len(G.pairs(doc))
    assert c["speciesPlacePairsAllSpecies"] == sum(v["matched"] for v in doc["places"].values()) >= c["speciesPlacePairs"]
    for v in doc["places"].values():
        assert v["ids"] == sorted(set(v["ids"])) and len(v["dataset"]) == 36 and v["title"] and v["fetchedAt"]
    assert 0 < c["pairsBeyondGbif"] < c["speciesPlacePairs"] and sum(v["beyondGbif"] for v in doc["places"].values()) == c["pairsBeyondGbif"]
    be = doc["places"]["25"]
    assert be["dataset"] == "6d9e952f-948c-4483-9807-575348147c7e" and be["doi"] == "10.15468/xoidmd" and len(be["ids"]) > 100


def test_the_hashed_files_are_not_touched_by_this_check():
    import hashlib
    sealed = json.loads((C.RESULTS / "forecasts-2023.json").read_text())
    assert sealed["store"]["sha256"] == hashlib.sha256((C.DATA / "stowaway.rl").read_bytes()).hexdigest()
