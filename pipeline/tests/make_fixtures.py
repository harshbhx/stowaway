"""Write tests/fixtures/expected.json: answers from data/stowaway.rl that the browser graph must reproduce.

Run after `stowaway build`:  python pipeline/tests/make_fixtures.py
"""
import json

import relate

from stowaway import config as C

CASES = [
    ("UK watch list, 2000, all groups", "watchlist", {"place": 91, "asOf": 2000, "limit": 30, "group": None, "fine": None}),
    ("UK watch list, 2000, insects", "watchlist", {"place": 91, "asOf": 2000, "limit": 30, "group": "insects", "fine": None}),
    ("Italy watch list, 1990, insects", "watchlist", {"place": None, "asOf": 1990, "limit": 30, "group": "insects", "fine": None, "_name": "Italy"}),
    ("India watch list, today, plants", "watchlist", {"place": None, "asOf": 2023, "limit": 30, "group": "plants", "fine": None, "_name": "India"}),
    ("UK size rule, 2000", "size_rule", {"place": 91, "asOf": 2000, "limit": 30, "group": None, "fine": None}),
    ("UK neighbour rule, 2000, insects", "neighbour_rule", {"place": 91, "asOf": 2000, "limit": 30, "group": "insects", "fine": None}),
    ("UK watch list, today, birds only", "watchlist", {"place": 91, "asOf": 2023, "limit": 30, "group": "other", "fine": "Birds"}),
    ("Harmonia search", "search_species", {"text": "Harmonia axyridis", "limit": 5}),
    ("Search by common name", "search_species", {"text": "tiger mosquito", "limit": 5}),
    ("Where next for the tiger mosquito, 2000", "where_next", {"taxon": None, "asOf": 2000, "limit": 30, "_taxon": "Aedes albopictus"}),
    ("Tiger mosquito arrivals, 2001 to 2010", "arrivals_of", {"taxon": None, "asOf": 2000, "_taxon": "Aedes albopictus"}),
    ("GBIF evidence, Germany, today", "seen_in", {"place": None, "ids": None, "_name": "Germany", "_ids_from": {"asOf": 2023, "limit": 40, "group": None, "fine": None}}),
    ("Near the UK border, 2000", "near_border", {"place": 91, "asOf": 2000, "km": 800, "limit": 20}),
    ("Route chains, tiger mosquito into the UK, 2000", "route_chains", {"taxon": None, "place": 91, "asOf": 2000, "sources": 40, "limit": 8, "_taxon": "Aedes albopictus"}),
    ("Route chains, brown marmorated stink bug into Spain, today", "route_chains", {"taxon": None, "place": None, "asOf": 2023, "sources": 40, "limit": 8, "_taxon": "Halyomorpha halys", "_name": "Spain"}),
    ("Route chains, Asian lady beetle into Germany, 1990", "route_chains", {"taxon": None, "place": None, "asOf": 1990, "sources": 40, "limit": 8, "_taxon": "Harmonia axyridis", "_name": "Germany"}),
    ("Stepping-stone places, 2000, all groups", "hubs", {"asOf": 2000, "group": None, "limit": 15}),
    ("Stepping-stone places, 1990, insects", "hubs", {"asOf": 1990, "group": "insects", "limit": 15}),
    ("Where the Germany list comes from, today, 100 species", "list_sources", {"place": None, "asOf": 2023, "limit": 100, "group": None, "_name": "Germany"}),
    ("Where the Spain insect list comes from, 2000", "list_sources", {"place": None, "asOf": 2000, "limit": 100, "group": "insects", "_name": "Spain"}),
]


def main() -> None:
    conn = relate.connect(str(C.DATA / "stowaway.rl"), read_only=True)
    out = []
    for name, query, params in CASES:
        p = dict(params)
        if "_name" in p:
            p["place"] = conn.execute("MATCH (r:Region {name: $n}) RETURN r.id AS id", {"n": p.pop("_name")}).fetchone()["id"]
        if "_taxon" in p:
            p["taxon"] = conn.execute("MATCH (t:Taxon {name: $n}) RETURN t.id AS id", {"n": p.pop("_taxon")}).fetchone()["id"]
        if "_ids_from" in p:
            wl = conn.execute((C.QUERIES / "watchlist.cypher").read_text(), {"place": p["place"], **p.pop("_ids_from")}).fetchall()
            p["ids"] = [int(r["id"]) for r in wl]
        rows = conn.execute((C.QUERIES / f"{query}.cypher").read_text(), p).fetchall()
        case = {"name": name, "query": query, "params": p, "ids": [int(r["id"]) for r in rows]}
        if query == "seen_in":   # ids alone would pass trivially: also pin the record counts
            case["values"] = [int(r["records"]) for r in rows]
            case["valueColumn"] = "records"
        if query == "route_chains":   # pin the whole chain (every place on it) and its score, not just where it starts
            case["chains"] = [[int(i) for i in r["ids"]] for r in rows]
            case["values"] = [round(float(r["score"]), 12) for r in rows]
            case["valueColumn"] = "score"
        out.append(case)
    uk = conn.execute("MATCH (r:Region {name: 'United Kingdom'}) RETURN r.id AS id").fetchone()["id"]
    assert uk == 91, uk
    path = C.ROOT / "tests" / "fixtures" / "expected.json"
    path.write_text(json.dumps({"store": "data/stowaway.rl", "cases": out}, indent=1) + "\n")
    print("wrote", path, len(out), "cases")


if __name__ == "__main__":
    main()
