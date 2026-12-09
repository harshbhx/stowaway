"""The GBIF accepted-key correction: key resolution, the committed file's shape, and that the store is left alone."""
import hashlib
import json
from pathlib import Path

from stowaway import config as C, gbif_accepted as G

ROOT = Path(__file__).resolve().parents[2]


def fake(table):
    return lambda key: table.get(key)


def test_synonym_resolves_to_its_accepted_key():
    f = fake({"9231809": {"key": 9231809, "taxonomicStatus": "HETEROTYPIC_SYNONYM", "acceptedKey": 2880539}})
    assert G.resolve_key("9231809", f) == ("2880539", "synonym")


def test_accepted_and_doubtful_keys_are_unchanged():
    f = fake({"1": {"taxonomicStatus": "ACCEPTED"}, "2": {"taxonomicStatus": "DOUBTFUL", "acceptedKey": 3}, "3": {"taxonomicStatus": "ACCEPTED", "acceptedKey": 3}})
    assert G.resolve_key("1", f) == ("1", "accepted")
    assert G.resolve_key("2", f) == ("2", "accepted")
    assert G.resolve_key("3", f) == ("3", "accepted")


def test_network_failure_keeps_the_stored_key_and_is_reported():
    assert G.resolve_key("7", lambda k: None) == ("7", "error")
    taxa = [{"id": 1, "gbif": "7"}, {"id": 2, "gbif": "8"}]
    doc, report = G.build_correction(taxa, {}, {"BE": 25}, fake({"8": {"taxonomicStatus": "ACCEPTED"}}), lambda k: [], "2026-12-09")
    assert report["unresolvedKeys"] == ["7"]
    assert doc["counts"]["keysUnresolved"] == 1 and doc["remapped"] == {}


def test_unknown_key_is_kept():
    assert G.resolve_key("5", lambda k: {}) == ("5", "unknown")


def test_only_pairs_below_the_threshold_under_the_stored_key_move():
    assert G.moved_pairs({"BE": 0, "FR": 50, "DE": 9}, {"BE": 39017, "FR": 60, "DE": 10, "NL": 9, "IT": 12}) == {"BE": 39017, "DE": 10, "IT": 12}


def test_build_correction_counts_and_shape():
    taxa = [{"id": 1, "gbif": "10"}, {"id": 2, "gbif": "20"}, {"id": 3, "gbif": "30"}]
    table = {"10": {"taxonomicStatus": "SYNONYM", "acceptedKey": 11}, "20": {"taxonomicStatus": "ACCEPTED"},
             "30": {"taxonomicStatus": "SYNONYM", "acceptedKey": 31}}
    facets = {"11": [("BE", 500), ("FR", 3)], "31": [("BE", 4), ("FR", 99)]}
    stored = {"10": {"BE": 2}, "30": {"FR": 99}}
    doc, report = G.build_correction(taxa, stored, {"BE": 25, "FR": 7}, fake(table), lambda k: facets[k], "2026-12-09")
    assert doc["counts"] == {"taxaChecked": 3, "keysChecked": 3, "keysUnresolved": 0, "taxaWithSynonymKey": 2, "pairsMoved": 1, "taxaWithMoves": 1}
    assert doc["remapped"] == {"1": ["10", "11"], "3": ["30", "31"]}
    assert doc["setAside"] == {"25": [1]} and doc["records"] == {"25": [500]}
    assert report == {"unresolvedKeys": [], "unknownKeys": [], "factsFailed": []}
    assert G.pairs(doc) == [(1, 25, 500)]


def test_committed_correction_file_shape():
    doc = json.loads((C.RESULTS / "gbif-accepted.json").read_text())
    assert {"date", "source", "counts", "remapped", "setAside", "records", "minRecords"} <= set(doc)
    assert doc["minRecords"] == C.GBIF_MIN_RECORDS
    c = doc["counts"]
    assert c["taxaChecked"] == 4697 and c["keysUnresolved"] == 0
    assert c["taxaWithSynonymKey"] == len(doc["remapped"]) > 0
    assert c["pairsMoved"] == sum(len(v) for v in doc["setAside"].values()) > 0
    assert set(doc["setAside"]) == set(doc["records"])
    for place, ids in doc["setAside"].items():
        assert ids == sorted(set(ids)) and len(ids) == len(doc["records"][place])
        assert all(n >= C.GBIF_MIN_RECORDS for n in doc["records"][place])
        assert all(t in doc["remapped"] for t in map(str, ids))
    assert all(a != b for a, b in doc["remapped"].values())


def test_belgium_known_cases():
    doc = json.loads((C.RESULTS / "gbif-accepted.json").read_text())
    assert doc["remapped"] and {t for t, p, _ in G.pairs(doc) if p == 25}
    be = set(doc["setAside"]["25"])
    # taxon ids of Quercus rubra, Silene coronaria, Acridotheres tristis, Lathyrus sativus
    import relate
    conn = relate.connect(str(C.DATA / "stowaway.rl"), read_only=True)
    try:
        ids = {r["name"]: r["id"] for r in conn.execute(
            "MATCH (t:Taxon) WHERE t.name IN $n RETURN t.name AS name, t.id AS id",
            {"n": ["Quercus rubra", "Silene coronaria", "Acridotheres tristis", "Lathyrus sativus", "Metcalfa pruinosa", "Geranium sibiricum", "Anoplophora chinensis"]}).fetchall()}
    finally:
        conn.close()
    for name in ("Quercus rubra", "Silene coronaria", "Acridotheres tristis", "Lathyrus sativus"):
        assert ids[name] in be, name
    for name in ("Metcalfa pruinosa", "Geranium sibiricum", "Anoplophora chinensis"):
        assert ids[name] not in be, name


def test_the_hashed_files_are_not_touched_by_the_correction():
    sealed = json.loads((C.RESULTS / "forecasts-2023.json").read_text())
    assert sealed["store"]["sha256"] == hashlib.sha256((C.DATA / "stowaway.rl").read_bytes()).hexdigest()
