"""Sealed forecasts: what STOWAWAY expects to be first recorded in each place in 2024 to 2033.

A back-test looks backwards. This file looks forwards, and is committed with its SHA-256 so that
nobody, including us, can adjust it once the records come in. It holds exactly what the site shows
for "Today": the top 20 of queries/watchlist.cypher on data/stowaway.rl, after setting aside species
flagged as possibly native and species GBIF already holds records of in that country.

Grade it with a later release of FirstRecords: a pick is a hit if that species has a first record in
that place dated 2024 to 2033.
"""
from __future__ import annotations

import hashlib
import json
import multiprocessing
from concurrent.futures import ProcessPoolExecutor

import relate

from . import config as C

SEALED_ON = "2026-12-03"
WINDOW = (C.TODAY + 1, C.TODAY + C.WINDOW)
TOP = 20
FETCH = 200            # rows asked of the watch list before species are set aside
GROUPS = [None, *C.GROUP_ORDER]
OUT = C.RESULTS / "forecasts-2023.json"
NOTE = C.RESULTS / "FORECASTS.md"


def one_list(conn, place: int, group: str | None) -> list[list]:
    """The Today list for one place and group, exactly as the site ranks it: [[taxon id, score], ...]."""
    wl = conn.execute((C.QUERIES / "watchlist.cypher").read_text(encoding="utf-8"),
                      {"place": place, "asOf": C.TODAY, "limit": FETCH, "group": group, "fine": None}).fetchall()
    keep = [r for r in wl if not r["possiblyNative"]]
    seen = conn.execute((C.QUERIES / "seen_in.cypher").read_text(encoding="utf-8"), {"place": place, "ids": [r["id"] for r in keep]}).fetchall()
    there = {s["id"] for s in seen if s["records"] > 0}
    return [[int(r["id"]), round(float(r["score"]), 6)] for r in keep if r["id"] not in there][:TOP]


def _chunk(places: list[int]) -> list[dict]:
    conn = relate.connect(str(C.DATA / "stowaway.rl"), read_only=True)
    try:
        return [{"place": p, "group": g or "all", "picks": one_list(conn, p, g)} for p in places for g in GROUPS]
    finally:
        conn.close()


def build(workers: int = 2) -> dict:
    store = C.DATA / "stowaway.rl"
    conn = relate.connect(str(store), read_only=True)
    places = conn.execute("MATCH (r:Region) RETURN r.id AS id, r.name AS name, r.gbifScope IS NOT NULL AS checked ORDER BY id").fetchall()
    conn.close()
    ids = [p["id"] for p in places]
    # fresh processes, not forks: a forked child inherits Relate's native state and hangs on its first query
    with ProcessPoolExecutor(workers, mp_context=multiprocessing.get_context("spawn")) as pool:
        lists = [row for part in pool.map(_chunk, [ids[i::workers] for i in range(workers)]) for row in part]
    conn = relate.connect(str(store), read_only=True)
    lists = sorted((l for l in lists if l["picks"]), key=lambda l: (l["place"], ["all", *C.GROUP_ORDER].index(l["group"])))
    used = sorted({t for l in lists for t, _ in l["picks"]})
    names = {r["id"]: r["name"] for r in conn.execute("MATCH (t:Taxon) WHERE t.id IN $ids RETURN t.id AS id, t.name AS name", {"ids": used}).fetchall()}
    conn.close()
    return {
        "what": "STOWAWAY sealed forecasts: species expected to be first recorded in each place",
        "asOf": C.TODAY, "window": list(WINDOW), "sealedOn": SEALED_ON, "top": TOP,
        "store": {"file": "data/stowaway.rl", "sha256": hashlib.sha256(store.read_bytes()).hexdigest()},
        "method": "queries/watchlist.cypher at asOf 2023, minus species flagged possibly native and species with "
                  f"{C.GBIF_MIN_RECORDS} or more GBIF occurrence records in the country (queries/seen_in.cypher)",
        "grading": f"A pick is a hit if the species has a first record in that place dated {WINDOW[0]} to {WINDOW[1]} in a "
                   "later release of FirstRecords. Compare with the size rule and neighbour rule on the same places.",
        "places": {str(p["id"]): {"name": p["name"], "gbifChecked": bool(p["checked"])} for p in places},
        "species": {str(t): names[t] for t in used},
        "lists": lists,
    }


def write() -> str:
    doc = build()
    text = json.dumps(doc, indent=None, separators=(",", ":"), ensure_ascii=False, sort_keys=True) + "\n"
    OUT.write_text(text, encoding="utf-8")
    sha = hashlib.sha256(text.encode()).hexdigest()
    picks = sum(len(l["picks"]) for l in doc["lists"])
    NOTE.write_text(f"""# Sealed forecasts, {WINDOW[0]} to {WINDOW[1]}

Sealed on {SEALED_ON}. File: [`forecasts-2023.json`](forecasts-2023.json). SHA-256:

```
{sha}
```

{len(doc['lists']):,} lists ({len({l['place'] for l in doc['lists']})} places, all species plus three groups), {picks:,} picks, {len(doc['species']):,} distinct species.
Each list is the top {TOP} the site shows for "Today": `queries/watchlist.cypher` on `data/stowaway.rl`
(SHA-256 `{doc['store']['sha256']}`), after setting aside species flagged as possibly native and species
GBIF already holds {C.GBIF_MIN_RECORDS} or more occurrence records of in that country.

## How to grade it

Take a later release of [FirstRecords](https://doi.org/10.5281/zenodo.18759840). A pick is a hit if that species has a
first record in that place dated {WINDOW[0]} to {WINDOW[1]}. Score the size rule and the neighbour rule on the same
places for comparison (`queries/size_rule.cypher`, `queries/neighbour_rule.cypher`).

## What to expect

In the back-test, 5 to 8 of every 100 top picks were recorded within ten years. Records take years to be
published, so an honest grading of this file is not possible before the mid-2030s. Most picks will miss.

## A known flaw in the sealed lists

The GBIF key stored for a species (`Taxon.gbif`, from FirstRecords) is sometimes a synonym's key, and GBIF holds almost no occurrence records under a synonym key. Example: *Quercus rubra* is stored as "Quercus borealis" (key 9231809): 0 records in Belgium under that key, 39,017 under the accepted key 2880539. So some species GBIF already holds plenty of records of were not set aside. The live site was corrected on 9 December 2026 (15,575 pairs, 607 species; see `results/gbif-accepted.json`). This file is hashed, so the sealed 2023 lists keep these species as they were: a later "hit" on one of them should be read with that in mind.

## Check that the file is what the store says

```sh
sha256sum results/forecasts-2023.json       # must print the hash above
pytest pipeline/tests/test_forecasts.py     # re-derives a sample of lists from the store
stowaway forecasts                          # re-derives all of them (about 10 minutes)
```
""", encoding="utf-8")
    print(f"sealed {len(doc['lists'])} lists, {picks} picks; sha256 {sha}")
    return sha
