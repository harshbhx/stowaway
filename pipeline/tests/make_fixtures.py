"""Write tests/fixtures/expected.json: answers from data/stowaway.rl that the browser graph must reproduce.

Run after `stowaway build`:  python pipeline/tests/make_fixtures.py
"""
import json

import relate

from stowaway import config as C

CASES = [
    ("UK watch list, 2000, all groups", "watchlist", {"place": 91, "asOf": 2000, "limit": 30, "group": None}),
    ("UK watch list, 2000, insects", "watchlist", {"place": 91, "asOf": 2000, "limit": 30, "group": "insects"}),
    ("Italy watch list, 1990, insects", "watchlist", {"place": None, "asOf": 1990, "limit": 30, "group": "insects", "_name": "Italy"}),
    ("India watch list, today, plants", "watchlist", {"place": None, "asOf": 2023, "limit": 30, "group": "plants", "_name": "India"}),
    ("UK size rule, 2000", "size_rule", {"place": 91, "asOf": 2000, "limit": 30, "group": None}),
    ("UK neighbour rule, 2000, insects", "neighbour_rule", {"place": 91, "asOf": 2000, "limit": 30, "group": "insects"}),
    ("Harmonia search", "search_species", {"text": "Harmonia axyridis", "limit": 5}),
    ("Near the UK border, 2000", "near_border", {"place": 91, "asOf": 2000, "km": 800, "limit": 20}),
]


def main() -> None:
    conn = relate.connect(str(C.DATA / "stowaway.rl"), read_only=True)
    out = []
    for name, query, params in CASES:
        p = dict(params)
        if "_name" in p:
            p["place"] = conn.execute("MATCH (r:Region {name: $n}) RETURN r.id AS id", {"n": p.pop("_name")}).fetchone()["id"]
        rows = conn.execute((C.QUERIES / f"{query}.cypher").read_text(), p).fetchall()
        out.append({"name": name, "query": query, "params": p, "ids": [int(r["id"]) for r in rows]})
    uk = conn.execute("MATCH (r:Region {name: 'United Kingdom'}) RETURN r.id AS id").fetchone()["id"]
    assert uk == 91, uk
    path = C.ROOT / "tests" / "fixtures" / "expected.json"
    path.write_text(json.dumps({"store": "data/stowaway.rl", "cases": out}, indent=1) + "\n")
    print("wrote", path, len(out), "cases")


if __name__ == "__main__":
    main()
