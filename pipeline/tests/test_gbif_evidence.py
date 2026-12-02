"""GBIF evidence and common names live in the full store only, and the registered test never reads them."""
from pathlib import Path

import pytest
import relate

from stowaway import config as C, data, gbif

ROOT = Path(__file__).resolve().parents[2]


def one(path, q, p=None):
    conn = relate.connect(str(ROOT / path), read_only=True)
    try:
        return conn.execute(q, p or {}).fetchall()
    finally:
        conn.close()


@pytest.mark.parametrize("T", C.CAPSULES)
def test_sealed_capsules_carry_no_present_day_data(T):
    path = f"data/capsules/{T}.rl"
    assert one(path, "MATCH ()-[s:SEEN_IN]->() RETURN count(s) AS n")[0]["n"] == 0
    assert one(path, "MATCH (e:Evidence) RETURN count(e) AS n")[0]["n"] == 0
    assert one(path, "MATCH (t:Taxon) WHERE t.common IS NOT NULL OR t.gbifChecked IS NOT NULL RETURN count(t) AS n")[0]["n"] == 0


def test_registered_queries_and_scoring_code_never_touch_gbif():
    for q in ("watchlist", "size_rule", "neighbour_rule", "reveal", "where_next", "whatif"):
        text = (C.QUERIES / f"{q}.cypher").read_text()
        assert "SEEN_IN" not in text and "Evidence" not in text and "gbifChecked" not in text, q
    for q in (C.QUERIES / "learn").glob("*.cypher"):
        assert "SEEN_IN" not in q.read_text(), q.name
    for mod in ("model.py", "metrics.py", "evaluate.py", "robustness.py", "learn_relate.py"):
        assert "gbif" not in (ROOT / "pipeline" / "stowaway" / mod).read_text().lower(), mod


def test_full_store_matches_the_gbif_cache():
    d = data.load()
    rows = gbif.load_presence(d)
    got = one("data/stowaway.rl", "MATCH ()-[s:SEEN_IN]->() RETURN count(s) AS n, min(s.records) AS lo")[0]
    assert got["n"] == len(rows) > 10_000
    assert got["lo"] >= C.GBIF_MIN_RECORDS
    ev = one("data/stowaway.rl", "MATCH (e:Evidence) RETURN e.source AS source, e.fetchedAt AS at, e.minRecords AS m")
    assert len(ev) == 1 and ev[0]["source"] == "GBIF" and ev[0]["m"] == C.GBIF_MIN_RECORDS


def test_country_counts_go_to_the_country_itself_not_its_islands():
    names = {r["name"] for r in one("data/stowaway.rl", "MATCH (r:Region) WHERE r.gbifScope = 'country' RETURN r.name AS name")}
    assert {"Spain", "United Kingdom", "United States of America", "France", "Australia", "South Korea"} <= names
    assert not {"Canary Islands", "Hawaii", "Tasmania", "Corsica", "Sicily"} & names


def test_known_cases():
    # the two examples in the issue: flagged today, never touched in a past capsule
    rows = one("data/stowaway.rl", """MATCH (t:Taxon)-[s:SEEN_IN]->(r:Region)
               WHERE (t.name = 'Columba livia' AND r.name = 'Germany') OR (t.name = 'Aedes albopictus' AND r.name = 'Germany')
               RETURN t.name AS name, t.common AS common, s.records AS n ORDER BY name""")
    assert [r["name"] for r in rows] == ["Aedes albopictus", "Columba livia"]
    assert rows[0]["common"] == "Asian tiger mosquito" and all(r["n"] >= 10 for r in rows)
    hits = one("data/stowaway.rl", "CALL db.index.fulltext.queryNodes('taxon_name', 'tiger mosquito') YIELD node RETURN node.name AS name LIMIT 3")
    assert "Aedes albopictus" in [h["name"] for h in hits]
