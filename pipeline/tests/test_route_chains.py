"""queries/route_chains.cypher: the chains of routes it returns are the real ones, and a sealed capsule gives the same."""
from pathlib import Path

import pytest
import relate

from stowaway import config as C

ROOT = Path(__file__).resolve().parents[2]
SOURCES = 40
CASES = [("Halyomorpha halys", "Spain", 2010), ("Aedes albopictus", "United Kingdom", 2000), ("Harmonia axyridis", "Germany", 1990)]


def chains(conn, species, place, as_of, limit=8):
    t = conn.execute("MATCH (t:Taxon {name: $n}) RETURN t.id AS id, t.group AS g", {"n": species}).fetchone()
    p = conn.execute("MATCH (r:Region {name: $n}) RETURN r.id AS id", {"n": place}).fetchone()["id"]
    rows = conn.execute((C.QUERIES / "route_chains.cypher").read_text(), {"taxon": t["id"], "place": p, "asOf": as_of, "sources": SOURCES, "limit": limit}).fetchall()
    return t, p, rows


def brute(conn, t, place, as_of, limit=8):
    """Every chain of up to three routes (same group, same capsule) from the species' 40 most recent places that never
    revisits a place, ranked the same way, found by walking the route table in Python."""
    rec = [r["id"] for r in conn.execute(
        "MATCH (t:Taxon {id: $t})-[r:RECORDED_IN]->(s:Region) WHERE r.year <= $y AND s.id <> $p RETURN s.id AS id ORDER BY r.year DESC, s.id ASC LIMIT $n",
        {"t": t["id"], "y": as_of, "p": place, "n": SOURCES}).fetchall()]
    edges: dict[int, dict[int, float]] = {}
    for r in conn.execute("MATCH (a:Region)-[h:ROUTE {asOf: $y, group: $g}]->(b:Region) RETURN a.id AS a, b.id AS b, h.q AS q", {"y": as_of, "g": t["g"]}).fetchall():
        edges.setdefault(r["a"], {})[r["b"]] = r["q"]
    found = set()

    def walk(path, qs):
        if len(path) > 1 and path[-1] == place:
            found.add((tuple(path), tuple(qs)))
            return
        if len(qs) < 3:
            for n, q in edges.get(path[-1], {}).items():
                if n not in path:
                    walk(path + [n], qs + [q])

    for s in rec:
        walk([s], [])

    def score(qs):
        x = 1.0
        for q in qs:
            x *= q
        return x

    return sorted(found, key=lambda c: (-score(c[1]), len(c[1]), c[0]))[:limit], score


@pytest.mark.parametrize("species,place,as_of", CASES)
def test_the_chains_are_the_real_paths_in_the_route_table(species, place, as_of):
    conn = relate.connect(str(ROOT / "data" / "stowaway.rl"), read_only=True)
    try:
        t, p, rows = chains(conn, species, place, as_of)
        want, score = brute(conn, t, p, as_of)
    finally:
        conn.close()
    assert [tuple(r["ids"]) for r in rows] == [c[0] for c in want]
    for r, (_, qs) in zip(rows, want):
        assert [round(q, 9) for q in r["qs"]] == [round(q, 9) for q in qs]
        assert r["score"] == pytest.approx(score(qs), rel=1e-9)
        assert 1 <= r["hops"] <= 3 and r["hops"] == len(qs)
        assert r["ids"][-1] == p and len(set(r["ids"])) == len(r["ids"])


def test_a_sealed_capsule_gives_the_same_chains_as_the_full_store():
    """The 2000 capsule holds nothing after 2000, yet its chains for 2000 are the full store's: routes are filtered by capsule."""
    full = relate.connect(str(ROOT / "data" / "stowaway.rl"), read_only=True)
    sealed = relate.connect(str(ROOT / "data" / "capsules" / "2000.rl"), read_only=True)
    try:
        _, _, a = chains(full, "Aedes albopictus", "United Kingdom", 2000)
        _, _, b = chains(sealed, "Aedes albopictus", "United Kingdom", 2000)
    finally:
        full.close()
        sealed.close()
    assert a and [tuple(r["ids"]) for r in a] == [tuple(r["ids"]) for r in b]
    assert [r["score"] for r in a] == [r["score"] for r in b]


def test_the_query_never_reads_gbif_evidence():
    text = (C.QUERIES / "route_chains.cypher").read_text()
    assert "SEEN_IN" not in text and "Evidence" not in text and "gbifChecked" not in text
