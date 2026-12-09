"""The plain-code oracle: ordinary Python re-derives what the Cypher answers, and the two must agree.

stowaway/oracle.py reads only raw facts from the committed stores (which species was first recorded in which
place in which year, which sub-region a place is in, and the stored ROUTE edges) with the most basic Cypher,
then does the arithmetic with dicts, loops and math. Nothing here shares code with queries/ or model.py.

  a. the watch list (queries/watchlist.cypher, run through relate-db) for 9 place / year / group cases
  b. the route strengths q, learned from the first records alone, against the stored ROUTE edges
  c. the published hits-per-100 of the registered back-test (results/scorecard.json), from the lists and the later records

Every store is opened read-only.
"""
import json
from pathlib import Path

import pytest
import relate

from stowaway import config as C, learn_relate, oracle as O

ROOT = Path(__file__).resolve().parents[2]
FULL = str(ROOT / "data" / "stowaway.rl")
SPAIN, UK, GERMANY, HAWAII, USA = 80, 91, 67, 255, 256
SCORE_TOL = 1e-9
Q_TOL = 1e-9


def capsule(T):
    return str(ROOT / "data" / "capsules" / f"{T}.rl")


@pytest.fixture(scope="module")
def facts():
    return O.read_facts(FULL)


@pytest.fixture(scope="module")
def routes():
    """Stored routes by capsule year: each sealed capsule's own, and the full store's for 2023."""
    r = {T: O.read_routes(capsule(T), T) for T in (1990, 2000, 2010)}
    r[2023] = O.read_routes(FULL, 2023)
    return r


def test_the_oracle_states_the_registered_numbers():
    """The oracle restates the model's numbers rather than importing them; they must still be the registered ones."""
    assert (O.WINDOW, O.LEARNED_UNTIL, O.SHRINK, O.KEEP) == (C.WINDOW, C.ROUTES_LEARNED_UNTIL, C.SHRINK, C.ROUTES_PER_TARGET)
    assert (O.RECENT, O.OLD_WEIGHT, O.TIEBREAK) == (C.RECENT_YEARS, C.OLD_WEIGHT, C.TIEBREAK)
    assert (O.NATIVE_MIN_PLACES, O.NATIVE_MIN_AGE) == (C.NATIVE_MIN_REGIONS, C.NATIVE_MIN_AGE)
    assert (O.EVAL_PLACES, O.MIN_ARRIVALS, list(O.GROUPS)) == (C.EVAL_PLACES, C.MIN_ARRIVALS, C.GROUP_ORDER)


def cypher_list(path, place, T, group, fine, limit):
    conn = relate.connect(path, read_only=True)
    try:
        return conn.execute((C.QUERIES / "watchlist.cypher").read_text(),
                            {"place": place, "asOf": T, "limit": limit, "group": group, "fine": fine}).fetchall()
    finally:
        conn.close()


def thinnest_place(facts, T):
    """The place with the fewest first records up to T (ties: lower id), among those with at least one."""
    n = {}
    for _, p, y in facts.records:
        if y <= T:
            n[p] = n.get(p, 0) + 1
    return min(n, key=lambda p: (n[p], p)), min(n.values())


CASES = [
    # (label, place, as_of, group, fine)
    ("Spain, 2000, insects", SPAIN, 2000, "insects", None),
    ("Spain, 2010, all groups", SPAIN, 2010, None, None),
    ("United Kingdom, 2000, all groups", UK, 2000, None, None),
    ("Hawaii, 1990, plants", HAWAII, 1990, "plants", None),
    ("United States, 1990, other", USA, 1990, "other", None),
    ("Germany, 2000, birds only (finer group)", GERMANY, 2000, None, "Birds"),
    ("Spain, today (2023), plants", SPAIN, 2023, "plants", None),
    ("the place with the fewest records up to 1990, 1990, all groups", None, 1990, None, None),
    ("the place with the fewest records up to 2000, 2000, insects", None, 2000, "insects", None),
]


@pytest.mark.parametrize("label,place,T,group,fine", CASES, ids=[c[0] for c in CASES])
def test_watch_list_oracle_agrees_with_the_cypher(facts, routes, label, place, T, group, fine):
    if place is None:
        place, n = thinnest_place(facts, T)
        assert n <= 5  # genuinely thin
    # the product path: the Cypher on the sealed capsule (the full store for today)
    store = FULL if T == 2023 else capsule(T)
    want = cypher_list(store, place, T, group, fine, 100)
    got = O.watch_list(facts, routes[T], place, T, group, 100, fine)
    assert want, "the case should not be empty"
    assert [r["id"] for r in want] == [g["id"] for g in got]
    for w, g in zip(want, got):
        assert abs(w["score"] - g["score"]) <= SCORE_TOL
        assert (w["spread"], w["firstSeen"], w["possiblyNative"]) == (g["spread"], g["firstSeen"], g["possiblyNative"])


def test_spain_2000_insects_tops_with_the_tiger_mosquito(facts, routes):
    top = O.watch_list(facts, routes[2000], SPAIN, 2000, "insects", 3)
    assert facts.group[top[0]["id"]] == "insects"
    conn = relate.connect(FULL, read_only=True)
    try:
        name = conn.execute("MATCH (t:Taxon {id: $i}) RETURN t.name AS n", {"i": top[0]["id"]}).fetchone()["n"]
    finally:
        conn.close()
    assert name == "Aedes albopictus"
    assert abs(top[0]["score"] - 0.416) < 1e-3  # the worked example in docs/model.mdx


def test_the_full_store_gives_the_same_list_as_the_sealed_capsule(facts, routes):
    """The oracle's list for the full store's own run of the Cypher too (the capsule has nothing after its year)."""
    want = cypher_list(FULL, SPAIN, 2000, "insects", None, 100)
    got = O.watch_list(facts, routes[2000], SPAIN, 2000, "insects", 100)
    assert [r["id"] for r in want] == [g["id"] for g in got]
    assert max(abs(w["score"] - g["score"]) for w, g in zip(want, got)) <= SCORE_TOL


def same_routes(mine, stored):
    assert mine.keys() == stored.keys()
    assert max(abs(mine[k] - stored[k]) for k in stored) <= Q_TOL


@pytest.mark.parametrize("T", [1990, 2010])
def test_route_strengths_relearned_from_first_records_match_the_stored_routes(T, routes):
    """q for every group, from the records in the sealed capsule alone (nothing after T is in the file)."""
    f = O.read_facts(capsule(T))
    assert max(y for _, _, y in f.records) <= T
    mine = O.learn_routes(f, T)
    assert len(mine) == 3 * 267 * O.KEEP
    same_routes(mine, routes[T])


def scratch_store(path, facts):
    """A bare store holding only the raw facts (places, species with their group, first records up to 2023), no routes."""
    conn = relate.connect(path)
    conn.execute("CREATE CONSTRAINT region_id FOR (r:Region) REQUIRE r.id IS UNIQUE")
    conn.execute("CREATE CONSTRAINT taxon_id FOR (t:Taxon) REQUIRE t.id IS UNIQUE")
    conn.execute("CREATE INDEX recorded_year FOR ()-[r:RECORDED_IN]-() ON (r.year)")
    conn.execute("UNWIND $ids AS i CREATE (:Region {id: i})", {"ids": sorted(facts.subregion)})
    conn.execute("UNWIND $rows AS t CREATE (:Taxon {id: t.id, group: t.g})",
                 {"rows": [{"id": t, "g": g} for t, g in facts.group.items()]})
    rows = [{"t": t, "r": p, "y": y} for t, p, y in facts.records]
    for i in range(0, len(rows), 5000):
        conn.execute("UNWIND $rows AS e MATCH (t:Taxon {id: e.t}), (r:Region {id: e.r}) CREATE (t)-[:RECORDED_IN {year: e.y}]->(r)",
                     {"rows": rows[i:i + 5000]})
    return conn


def test_the_learning_cypher_rerun_on_the_raw_facts_gives_the_stored_routes(facts, routes, tmp_path):
    """queries/learn/ itself, run again from nothing but the records (every one up to 2023, so anything that let a
    later record into the 1990 routes would show), gives the stored 1990 routes, and the oracle's."""
    conn = scratch_store(str(tmp_path / "scratch.rl"), facts)
    try:
        learn_relate.learn(conn, 1990)
        rows = conn.execute("MATCH (a:Region)-[r:ROUTE {asOf: 1990}]->(b:Region) RETURN a.id AS a, b.id AS b, r.group AS g, r.q AS q").fetchall()
    finally:
        conn.close()
    again = {(int(r["a"]), int(r["b"]), r["g"]): float(r["q"]) for r in rows}
    same_routes(again, routes[1990])
    same_routes(O.learn_routes(facts, 1990), again)


def test_routes_for_today_are_the_2010_routes(routes):
    """"Today" (2023) learns from the last full decade, 2001 to 2010: the same strengths as the 2010 capsule's."""
    assert {k: v for k, v in routes[2023].items()} == routes[2010]


@pytest.mark.parametrize("T", [1990, 2000])
def test_published_hits_per_100_recomputed_from_the_lists_and_the_later_records(facts, routes, T):
    card = json.loads((ROOT / "results" / "scorecard.json").read_text())["years"][str(T)]
    hits, used = O.hits_per_100(facts, routes[T], T)
    assert used == [p["id"] for p in card["places"]]
    assert abs(hits - card["relate"]["p100"]) <= 1e-9
