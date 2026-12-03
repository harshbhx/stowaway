"""The sealed forecast file matches its published hash and can be re-derived from the store."""
import hashlib
import json
import re
from pathlib import Path

import relate

from stowaway import config as C, forecasts

ROOT = Path(__file__).resolve().parents[2]
text = forecasts.OUT.read_text()
doc = json.loads(text)


def test_hash_in_the_note_and_readme_is_the_file_hash():
    sha = hashlib.sha256(text.encode()).hexdigest()
    assert sha in forecasts.NOTE.read_text()
    assert sha in (ROOT / "README.md").read_text()


def test_sealed_against_the_committed_store():
    assert doc["store"]["sha256"] == hashlib.sha256((C.DATA / "stowaway.rl").read_bytes()).hexdigest()
    assert doc["window"] == [2024, 2033] and doc["asOf"] == C.TODAY


def test_a_sample_of_lists_re_derives_from_the_store():
    conn = relate.connect(str(C.DATA / "stowaway.rl"), read_only=True)
    by_key = {(l["place"], l["group"]): l["picks"] for l in doc["lists"]}
    for place, group in [(80, "insects"), (91, "all"), (118, "plants"), (256, "other"), (126, "insects"), (20, "all")]:
        got = forecasts.one_list(conn, place, None if group == "all" else group)
        assert got == by_key[(place, group)], (place, group)
    conn.close()


def test_no_pick_is_already_recorded_or_already_in_gbif():
    conn = relate.connect(str(C.DATA / "stowaway.rl"), read_only=True)
    for l in doc["lists"][:: max(1, len(doc["lists"]) // 40)]:
        ids = [t for t, _ in l["picks"]]
        n = conn.execute("""MATCH (t:Taxon)-[r:RECORDED_IN|SEEN_IN]->(b:Region {id: $place}) WHERE t.id IN $ids
                            RETURN count(r) AS n""", {"place": l["place"], "ids": ids}).fetchone()["n"]
        assert n == 0, l["place"]
    conn.close()


def test_file_is_canonical_json():
    assert text == json.dumps(doc, indent=None, separators=(",", ":"), ensure_ascii=False, sort_keys=True) + "\n"
    assert not re.search(r"\d{4}-\d\d-\d\dT", text)   # no timestamps: the same store always gives the same bytes
