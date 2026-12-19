"""Fast checks on the committed stores and the model. Run: pytest pipeline/tests"""
import json
from pathlib import Path

import numpy as np
import relate

from stowaway import config as C, metrics

ROOT = Path(__file__).resolve().parents[2]


def q(path, query, params=None):
    conn = relate.connect(str(ROOT / path), read_only=True)
    try:
        return conn.execute(query, params or {}).fetchall()
    finally:
        conn.close()


def test_full_store_counts_match_build_report():
    rep = json.loads((ROOT / "data" / "BUILD.json").read_text())["full"]
    assert q("data/stowaway.rl", "MATCH (t:Taxon) RETURN count(t) AS n")[0]["n"] == rep["taxa"]
    assert q("data/stowaway.rl", "MATCH ()-[r:RECORDED_IN]->() RETURN count(r) AS n")[0]["n"] == rep["records"]
    assert q("data/stowaway.rl", "MATCH ()-[r:ROUTE]->() RETURN count(r) AS n")[0]["n"] == rep["routes"]


def test_capsules_are_sealed():
    for T in C.CAPSULES:
        latest = q(f"data/capsules/{T}.rl", "MATCH ()-[r:RECORDED_IN]->() RETURN max(r.year) AS y")[0]["y"]
        assert latest <= T
        years = {r["y"] for r in q(f"data/capsules/{T}.rl", "MATCH ()-[r:ROUTE]->() RETURN DISTINCT r.asOf AS y")}
        assert years == {T}


def test_one_route_per_pair_group_and_capsule():
    dup = q("data/stowaway.rl", """MATCH (a:Region)-[r:ROUTE]->(b:Region)
        WITH a, b, r.asOf AS y, r.group AS g, count(*) AS n WHERE n > 1 RETURN count(*) AS dups""")[0]["dups"]
    assert dup == 0


def test_routes_into_each_place_are_capped():
    worst = q("data/stowaway.rl", """MATCH (:Region)-[r:ROUTE]->(b:Region)
        WITH b, r.asOf AS y, r.group AS g, count(*) AS n RETURN max(n) AS m""")[0]["m"]
    assert worst <= C.ROUTES_PER_TARGET


def test_whatif_leaves_no_trace():
    path = ROOT / "data" / "stowaway.rl"
    conn = relate.connect(str(path), read_only=True)
    before = conn.execute("MATCH ()-[r]->() RETURN count(r) AS n").fetchone()["n"]
    conn.close()
    # the what-if writes, so run it on a scratch copy
    import shutil
    import tempfile
    with tempfile.TemporaryDirectory() as d:
        tmp = Path(d) / "copy.rl"
        shutil.copy(path, tmp)
        c = relate.connect(str(tmp))
        c.execute((C.QUERIES / "whatif.cypher").read_text(), {"taxon": 1, "at": 21, "place": 91, "asOf": 2000, "limit": 5})
        after = c.execute("MATCH ()-[r]->() RETURN count(r) AS n").fetchone()["n"]
        c.close()
    assert after == before


def test_auc_matches_definition():
    y = np.array([0, 0, 1, 1, 0, 1])
    s = np.array([0.1, 0.4, 0.35, 0.8, 0.2, 0.9])
    # 3 positives x 3 negatives = 9 pairs; positives beat negatives in 8 of them
    assert abs(metrics.auc(y, s) - 8 / 9) < 1e-9


def test_scorecard_verdict_is_reproducible_from_its_numbers():
    card = json.loads((ROOT / "results" / "scorecard.json").read_text())
    for c in card["verdict"]["checks"]:
        assert c["passSize"] == (c["graph"] >= C.PASS_VS_SIZE * c["size"])
        assert c["passNeighbour"] == (c["graph"] >= C.PASS_VS_NEIGHBOUR * c["neighbour"])
