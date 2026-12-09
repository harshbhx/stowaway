"""The engine room's graph queries and Relate's schema introspection, on the committed stores.

queries/indexes.cypher (SHOW INDEXES), queries/constraints.cypher (SHOW CONSTRAINTS) and queries/graph/schema.cypher
(CALL db.schema.visualization()) report the store's shape; queries/graph/*.cypher answer with paths the site draws.
The browser runs the same files: apps/web/src/engine/parity.test.ts checks it gets what tests/fixtures/expected.json
recorded here (make_fixtures.py).
"""
import math
from pathlib import Path

import pytest
import relate

from stowaway import config as C

ROOT = Path(__file__).resolve().parents[2]
STORES = ["data/stowaway.rl"] + [f"data/capsules/{T}.rl" for T in C.CAPSULES]

# what each query needs: the uniqueness constraints and year filters (range), search (full-text), "near the border"
# (point) and "spreads like" (vector)
INDEXES = {
    "continent_name": "RANGE", "recorded_year": "RANGE", "region_id": "RANGE", "region_location": "POINT",
    "region_name": "FULLTEXT", "route_asof": "RANGE", "subregion_name": "RANGE", "taxon_genome": "VECTOR",
    "taxon_id": "RANGE", "taxon_name": "FULLTEXT",
}
# the graph model README.md draws, label by label
MODEL = {
    "Region-IN->Subregion", "Subregion-IN->Continent", "Region-ROUTE->Region", "Taxon-RECORDED_IN->Region",
    "Taxon-SEEN_IN->Region",
}


def read(path, name, params=None):
    conn = relate.connect(str(ROOT / path), read_only=True)
    try:
        cur = conn.execute((C.QUERIES / f"{name}.cypher").read_text(), params or {})
        return cur.fetchall() if not name.startswith("graph/") else cur.graph()
    finally:
        conn.close()


def one(path, q, p=None):
    conn = relate.connect(str(ROOT / path), read_only=True)
    try:
        return conn.execute(q, p or {}).fetchall()
    finally:
        conn.close()


@pytest.mark.parametrize("path", STORES)
def test_every_store_keeps_the_indexes_the_queries_use(path):
    rows = read(path, "indexes")
    assert {r["name"]: r["type"] for r in rows} == INDEXES
    assert all(r["state"] == "ONLINE" for r in rows)
    assert [r["name"] for r in rows] == sorted(INDEXES)   # the file orders by name, so the browser's list compares row by row


@pytest.mark.parametrize("path", STORES)
def test_every_store_enforces_unique_ids(path):
    rows = read(path, "constraints")
    assert [(r["name"], r["type"], r["labelsOrTypes"], r["properties"]) for r in rows] == [
        ("continent_name", "NODE_PROPERTY_UNIQUENESS", ["Continent"], ["name"]),
        ("region_id", "NODE_PROPERTY_UNIQUENESS", ["Region"], ["id"]),
        ("subregion_name", "NODE_PROPERTY_UNIQUENESS", ["Subregion"], ["name"]),
        ("taxon_id", "NODE_PROPERTY_UNIQUENESS", ["Taxon"], ["id"]),
    ]


def test_the_schema_drawing_holds_the_graph_model():
    """db.schema.visualization() draws every label-type-label a MATCH finds, and, as Neo4j's procedure does, works the
    pairs out from which labels each type starts and ends at: IN starts at Region and Subregion and ends at Subregion
    and Continent, so it also draws Region-IN->Continent and Subregion-IN->Subregion, which no relationship has."""
    g = read("data/stowaway.rl", "graph/schema")
    label = {n.id: n.labels[0] for n in g.nodes}
    drawn = {f"{label[r.start_node]}-{r.type}->{label[r.end_node]}" for r in g.relationships}
    found = {f"{r['a']}-{r['t']}->{r['b']}" for r in one("data/stowaway.rl", "MATCH (a)-[r]->(b) RETURN DISTINCT labels(a)[0] AS a, type(r) AS t, labels(b)[0] AS b")}
    assert found == MODEL
    assert drawn - found == {"Region-IN->Continent", "Subregion-IN->Subregion"}
    assert found <= drawn
    assert sorted(label.values()) == ["Capsule", "Continent", "Evidence", "Meta", "Region", "Subregion", "Taxon"]
    # each label carries the indexes Relate keeps on it
    region = next(n for n in g.nodes if n.labels == ["Region"])
    assert "location" in dict(region)["indexes"]


def test_the_routes_into_a_place_are_its_strongest_routes_as_paths():
    spain = one("data/stowaway.rl", "MATCH (r:Region {name: 'Spain'}) RETURN r.id AS id")[0]["id"]
    g = read("data/stowaway.rl", "graph/routes_into", {"place": spain, "asOf": 2000, "group": "insects", "limit": 20})
    want = one("data/stowaway.rl", """MATCH (a:Region)-[rt:ROUTE {asOf: 2000, group: 'insects'}]->(b:Region {id: $p})
                                      RETURN a.id AS a ORDER BY rt.q DESC, a.id ASC LIMIT 20""", {"p": spain})
    ids = {n.id: dict(n) for n in g.nodes}
    routes = [r for r in g.relationships if r.type == "ROUTE"]
    assert sorted(ids[r.start_node]["id"] for r in routes) == sorted(w["a"] for w in want)
    assert all(ids[r.end_node]["id"] == spain for r in routes)
    # every place a route comes from is drawn in its world region
    ins = [r for r in g.relationships if r.type == "IN"]
    assert sorted(r.start_node for r in ins) == sorted(r.start_node for r in routes)


def test_the_chains_are_paths_from_where_the_species_is_to_the_place():
    """graph/chains.cypher draws the strongest chains of one or two routes; each is a real path of the species' group
    and capsule, it starts in a place the species was recorded in by then, and a sealed capsule draws the same."""
    full = "data/stowaway.rl"
    t = one(full, "MATCH (t:Taxon {name: 'Aedes albopictus'}) RETURN t.id AS id, t.group AS g")[0]
    spain = one(full, "MATCH (r:Region {name: 'Spain'}) RETURN r.id AS id")[0]["id"]
    params = {"taxon": t["id"], "place": spain, "asOf": 2000, "limit": 15}
    conn = relate.connect(str(ROOT / full), read_only=True)
    try:
        rows = conn.execute((C.QUERIES / "graph" / "chains.cypher").read_text(), params).fetchall()
    finally:
        conn.close()
    assert len(rows) == 15
    rec = {r["id"] for r in one(full, "MATCH (:Taxon {id: $t})-[r:RECORDED_IN]->(a:Region) WHERE r.year <= 2000 RETURN a.id AS id", {"t": t["id"]})}
    scores = [r["score"] for r in rows]
    assert scores == sorted(scores, reverse=True)
    for r in rows:
        recorded, chain = r["recorded"], r["chain"]
        hops = chain.relationships
        assert recorded.nodes[0]["id"] == t["id"] and recorded.relationships[0]["year"] <= 2000
        assert chain.nodes[0]["id"] == spain and chain.nodes[-1]["id"] == recorded.nodes[-1]["id"] in rec
        assert 1 <= len(hops) <= 2 and all(h["asOf"] == 2000 and h["group"] == t["g"] for h in hops)
        assert r["score"] == pytest.approx(math.prod(h["q"] for h in hops), rel=1e-12)
    sealed = read("data/capsules/2000.rl", "graph/chains", params)
    drawn = read(full, "graph/chains", params)
    key = lambda g: sorted((dict(n).get("id"), tuple(n.labels)) for n in g.nodes)   # noqa: E731
    assert key(sealed) == key(drawn)


def test_the_graph_queries_are_reads_and_never_read_gbif():
    for f in ["graph/schema", "graph/routes_into", "graph/chains", "graph/answer", "indexes", "constraints"]:
        text = (C.QUERIES / f"{f}.cypher").read_text()
        body = "\n".join(line for line in text.splitlines() if not line.lstrip().startswith("//"))
        assert not any(w in body for w in ("CREATE", "MERGE", "DELETE", "SET ", "REMOVE")), f
    for f in ["graph/routes_into", "graph/chains"]:
        assert "SEEN_IN" not in (C.QUERIES / f"{f}.cypher").read_text()
