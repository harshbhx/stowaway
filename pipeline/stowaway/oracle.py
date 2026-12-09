"""A plain-code oracle for the model.

It re-derives, in ordinary Python (dicts, loops, math), what the Cypher in queries/ answers: the route
strengths (queries/learn/) and the watch list (queries/watchlist.cypher). It reads only raw facts from a
committed .rl store with the most basic Cypher there is (a node, an edge, a property; no filtering, no
aggregation, no ranking) and the numbers below are written out again here, not imported from config.py,
so a change to the model has to be made in two independent places before the tests agree.

Used by pipeline/tests/test_oracle.py and scripts/sabotage.py. Never writes to a store.
"""
from __future__ import annotations

import math
from collections import defaultdict
from dataclasses import dataclass

import relate

# The registered model (docs/model.md, docs/PREREG.md), restated on purpose.
WINDOW = 10            # routes are learned from the ten years up to the capsule year
LEARNED_UNTIL = 2010   # a capsule after 2010 still uses routes learned up to 2010
SHRINK = 20            # pseudo-count pulling small routes towards the all-species route
KEEP = 40              # strongest incoming routes kept per place, group and capsule
RECENT = 20            # a source place the species reached in the last 20 years counts in full ...
OLD_WEIGHT = 0.3       # ... older ones at this weight
TIEBREAK = 0.000001    # x places the species is in
NATIVE_MIN_PLACES = 5
NATIVE_MIN_AGE = 50
GROUPS = ("plants", "insects", "other")
EVAL_PLACES = 30
MIN_ARRIVALS = 5


@dataclass
class Facts:
    records: list[tuple[int, int, int]]      # (species id, place id, year first recorded)
    group: dict[int, str]                    # species id -> plants / insects / other
    fine: dict[int, str]                     # species id -> finer group
    subregion: dict[int, object]             # place id -> world sub-region
    by_taxon: dict[int, list[tuple[int, int]]]  # species id -> [(place id, year)]
    _upto: dict | None = None                # cache: capsule year -> species id -> records up to it

    def upto(self, as_of: int) -> dict[int, list[tuple[int, int]]]:
        """What was known at the end of `as_of`: each species' records up to then, species with none left out."""
        if self._upto is None:
            self._upto = {}
        if as_of not in self._upto:
            known = {t: [(p, y) for p, y in recs if y <= as_of] for t, recs in self.by_taxon.items()}
            self._upto[as_of] = {t: r for t, r in known.items() if r}
        return self._upto[as_of]


def read_facts(path: str) -> Facts:
    conn = relate.connect(path, read_only=True)
    try:
        rec = conn.execute("MATCH (t:Taxon)-[r:RECORDED_IN]->(p:Region) RETURN t.id AS t, p.id AS p, r.year AS y").fetchall()
        tax = conn.execute("MATCH (t:Taxon) RETURN t.id AS id, t.group AS g, t.taxaGroup AS f").fetchall()
        reg = conn.execute("MATCH (p:Region) RETURN p.id AS id, p.subregion AS s").fetchall()
    finally:
        conn.close()
    records = [(int(r["t"]), int(r["p"]), int(r["y"])) for r in rec]
    by_taxon: dict[int, list[tuple[int, int]]] = defaultdict(list)
    for t, p, y in records:
        by_taxon[t].append((p, y))
    return Facts(records, {int(t["id"]): t["g"] for t in tax}, {int(t["id"]): t["f"] for t in tax},
                 {int(p["id"]): p["s"] for p in reg}, dict(by_taxon))


def read_routes(path: str, as_of: int) -> dict[tuple[int, int, str], float]:
    """The ROUTE edges stored for one capsule year: (from place, to place, group) -> q."""
    conn = relate.connect(path, read_only=True)
    try:
        rows = conn.execute("MATCH (a:Region)-[r:ROUTE]->(b:Region) WHERE r.asOf = $T RETURN a.id AS a, b.id AS b, r.group AS g, r.q AS q",
                            {"T": as_of}).fetchall()
    finally:
        conn.close()
    return {(int(r["a"]), int(r["b"]), r["g"]): float(r["q"]) for r in rows}


def watch_list(f: Facts, routes: dict, place: int, as_of: int, group: str | None, limit: int, fine: str | None = None) -> list[dict]:
    """Foreign species not yet in `place` by `as_of`, ranked by the routes into it. See queries/watchlist.cypher."""
    into = {(a, g): q for (a, b, g), q in routes.items() if b == place}
    my_sub = f.subregion[place]
    out = []
    for t, seen in f.upto(as_of).items():
        g = f.group[t]
        if group is not None and g != group:
            continue
        if fine is not None and f.fine[t] != fine:
            continue
        if any(p == place for p, _ in seen):
            continue
        lq, via = 0.0, 0
        for a, y in seen:
            q = into.get((a, g))
            if q is not None:
                lq += math.log(1 - q) * (1.0 if y > as_of - RECENT else OLD_WEIGHT)
                via += 1
        if not via:
            continue
        spread = len(seen)
        first_seen = min(y for _, y in seen)
        in_sub = sum(1 for p, _ in seen if my_sub is not None and f.subregion[p] == my_sub)
        out.append({"id": t, "score": 1 - math.exp(lq) + TIEBREAK * spread, "spread": spread, "firstSeen": first_seen,
                    "possiblyNative": spread >= NATIVE_MIN_PLACES and first_seen <= as_of - NATIVE_MIN_AGE and in_sub == 0})
    out.sort(key=lambda r: (r["possiblyNative"], -r["score"], r["id"]))
    return out[:limit]


def learn_routes(f: Facts, as_of: int, groups=GROUPS) -> dict[tuple[int, int, str], float]:
    """Route strengths from the first records alone, the way docs/model.md defines them:

        eligible(a, b) = species in a and not in b at the end of (until - 10)
        moved(a, b)    = of those, the ones first recorded in b from (until - 9) to until
        q_all          = (moved_all + 20 * base) / (eligible_all + 20)        over every species
        q(a, b)        = (moved + 20 * q_all) / (eligible + 20)              per group
        keep the 40 strongest into each place (ties: lower place id first)

    where until = min(as_of, 2010) and base = all moves / all chances to move over every ordered pair."""
    until = min(as_of, LEARNED_UNTIL)
    before = until - WINDOW
    places = sorted(f.subregion)
    n_all = defaultdict(int)
    moved_all, both_all = defaultdict(int), defaultdict(int)
    n = {g: defaultdict(int) for g in groups}
    moved, both = ({g: defaultdict(int) for g in groups} for _ in range(2))
    for t, recs in f.by_taxon.items():
        old = [p for p, y in recs if y <= before]
        new = [p for p, y in recs if before < y <= until]
        g = f.group[t]
        for a in old:
            n_all[a] += 1
            n[g][a] += 1
            for b in new:
                moved_all[a, b] += 1
                moved[g][a, b] += 1
            for b in old:
                if a != b:
                    both_all[a, b] += 1
                    both[g][a, b] += 1
    held = sum(n_all.values())
    base = sum(moved_all.values()) / (held * (len(places) - 1) - sum(both_all.values()))
    q_all = {(a, b): (moved_all.get((a, b), 0) + SHRINK * base) / (n_all[a] - both_all.get((a, b), 0) + SHRINK)
             for a in places for b in places if a != b}
    routes = {}
    for g in groups:
        for b in places:
            cand = []
            for a in places:
                if a == b:
                    continue
                elig = n[g][a] - both[g].get((a, b), 0)
                cand.append((-(moved[g].get((a, b), 0) + SHRINK * q_all[a, b]) / (elig + SHRINK), a))
            cand.sort()
            for negq, a in cand[:KEEP]:
                routes[a, b, g] = round(-negq, 6)
    return routes


def eval_places(f: Facts, as_of: int) -> list[int]:
    """The 30 places with the most first records up to the capsule year (known then, no peeking); ties: lower id."""
    n = defaultdict(int)
    for _, p, y in f.records:
        if y <= as_of:
            n[p] += 1
    return sorted(f.subregion, key=lambda p: (-n[p], p))[:EVAL_PLACES]


def hits_per_100(f: Facts, routes: dict, as_of: int) -> tuple[float, list[int]]:
    """The registered back-test as the scorecard's "graph, in Relate" column defines it: for each scored place, the share of
    the top 100 not-possibly-native picks (the watch list's first 160 rows, native ones dropped) that were first recorded there
    in the next ten years, averaged over the places that have at least 5 such arrivals among their candidates, times 100."""
    shares, used = [], []
    for b in eval_places(f, as_of):
        arrived = {t for t, recs in f.by_taxon.items() if any(p == b and as_of < y <= as_of + WINDOW for p, y in recs)}
        known = f.upto(as_of)
        rows = watch_list(f, routes, b, as_of, None, 160)
        # candidates: anything seen somewhere by as_of, not in b yet, not possibly native (not only those with a route)
        my_sub = f.subregion[b]
        arrivals = 0
        for t in arrived:
            seen = known.get(t)
            if not seen or any(p == b for p, _ in seen):
                continue
            first = min(y for _, y in seen)
            native = len(seen) >= NATIVE_MIN_PLACES and first <= as_of - NATIVE_MIN_AGE and not any(
                my_sub is not None and f.subregion[p] == my_sub for p, _ in seen)
            arrivals += not native
        if arrivals < MIN_ARRIVALS:
            continue
        picks = [r["id"] for r in rows if not r["possiblyNative"]][:100]
        shares.append(sum(t in arrived for t in picks) / len(picks))
        used.append(b)
    return sum(shares) / len(shares) * 100, used
