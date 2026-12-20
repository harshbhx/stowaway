"""The counts behind `stowaway validate` (exploratory, after the registered test). See validate.py."""
from __future__ import annotations

import numpy as np
import relate

from . import config as C
from .validate import (GROUPS, K, K_WIDE, METHODS, Entry, Store, graph_scores, places_of, possibly_native, rule_scores,
                       top)


def matching(entries: list[Entry], m: dict) -> dict:
    tiers: dict[str, int] = {}
    for e in entries:
        tiers[m[e.key]["tier"]] = tiers.get(m[e.key]["tier"], 0) + 1
    miss = sorted(e.name for e in entries if not m[e.key]["rows"])
    return {"entries": len(entries), "matched": len(entries) - len(miss), "byStep": tiers, "unmatched": miss}


def _official_rows(entries: list[Entry], m: dict) -> dict[int, set[str]]:
    rows: dict[int, set[str]] = {}
    for e in entries:
        for r in m[e.key]["rows"]:
            rows.setdefault(r, set()).add(e.key)
    return rows


def in_gbif(st: Store, counts: dict) -> np.ndarray:
    """GBIF already holds 10 or more records of the species in that country: the store's evidence (species checked
    for the site) plus data/external/gbif_country_counts.csv (every species named by an official list, and every
    species near the top of a simple rule's list for these places)."""
    out = st.seen.copy()
    rows: dict[str, list[int]] = {}
    for i, k in enumerate(st.gbif):
        if k:
            rows.setdefault(k, []).append(i)
    cols: dict[str, list[int]] = {}
    for j, iso in enumerate(st.iso2):
        cols.setdefault(iso, []).append(j)
    for (key, iso), n in counts.items():
        if n >= C.GBIF_MIN_RECORDS and key in rows and iso in cols:
            out[np.ix_(rows[key], cols[iso])] = True
    return out


def _lists_today(st: Store, sealed: dict, cols: list[int], present: np.ndarray, extra: int = 0):
    """For each place and group with a sealed list: the sealed picks and each simple rule's top (same length + extra),
    over the same candidates: not recorded there, not possibly native there, not already in GBIF there."""
    T = C.TODAY
    P = st.Y <= T
    native, rules = possibly_native(st, T), rule_scores(st, T)
    row_of = {int(t): i for i, t in enumerate(st.ids)}
    pid = {j: p for p, j in st.places.items()}
    sealed_lists = {(l["place"], l["group"]): [row_of[t] for t, _ in l["picks"]] for l in sealed["lists"]}
    anywhere = P.any(axis=1)
    for j in cols:
        for g in GROUPS:
            picks = sealed_lists.get((pid[j], g))
            if not picks:
                continue
            gm = np.ones(len(st.ids), bool) if g == "all" else st.group == C.GROUP_ORDER.index(g)
            ok = anywhere & ~P[:, j] & ~native[:, j] & ~present[:, j] & gm
            L = len(picks) + extra
            yield j, g, ok, {"graph": picks, "size": top(st, rules["size"][:, j], ok, L),
                             "neighbour": top(st, rules["neighbour"][:, j], ok, L)}


def unchecked_keys(st: Store, sealed: dict, cols: list[int], checked: set[str], extra: int = 40) -> set[str]:
    """GBIF keys near the top of a simple rule's list that the site never checked: fetched so the set-aside is even."""
    out = set()
    for _, _, _, lists in _lists_today(st, sealed, cols, st.seen, extra):
        out |= {st.gbif[r] for m in ("size", "neighbour") for r in lists[m] if st.gbif[r] and st.gbif[r] not in checked}
    return out


def today(st: Store, sealed: dict, entries: list[Entry], m: dict, cols: list[int], present: np.ndarray,
          already: np.ndarray, checked: set[str]) -> dict:
    """Part 1: official species on the sealed 2023 lists, and on the simple rules' lists built the same way.
    `present` (GBIF evidence by FirstRecords' key) builds the simple rules' lists, as it built the sealed ones;
    `already` adds GBIF evidence by accepted species, and an official species it marks is not counted there."""
    P = st.Y <= C.TODAY
    off = _official_rows(entries, m)
    name = {e.key: e.name for e in entries}

    def there(k, j):       # the official species is already in the place under any of its matched names
        return any(P[r, j] or already[r, j] for r in m[k]["rows"])

    tally = {k: {"picks": 0, "pairs": set(), "species": set(), "places": set(), "unchecked": 0} for k in METHODS}
    chance, n_lists, n_picks, found = 0.0, 0, 0, []
    for j, g, ok, lists in _lists_today(st, sealed, cols, present):
        n_lists, n_picks, L = n_lists + 1, n_picks + len(lists["graph"]), len(lists["graph"])
        for meth, rows in lists.items():
            t = tally[meth]
            t["unchecked"] += sum(1 for r in rows if st.gbif[r] not in checked)
            hits = {}
            for rank, r in enumerate(rows, 1):
                for k in off.get(r, ()):
                    if not there(k, j):
                        hits.setdefault(k, (rank, r))
            t["picks"] += len(hits)
            t["pairs"] |= {(j, k) for k in hits}
            t["species"] |= set(hits)
            t["places"] |= {j} if hits else set()
            if meth == "graph":
                found += [{"place": st.pname[j], "group": g, "rank": rank, "species": name[k], "taxon": st.names[r],
                           "onSize": r in lists["size"], "onNeighbour": r in lists["neighbour"]}
                          for k, (rank, r) in hits.items()]
        cand = np.where(ok)[0]
        n_off = sum(1 for r in cand if any(not there(k, j) for k in off.get(r, ())))
        chance += L * n_off / max(len(cand), 1)
    out = {"places": len(cols), "lists": n_lists, "picks": n_picks, "listLength": K, "expectedByChance": round(chance, 2)}
    for k, t in tally.items():
        out[k] = {"picks": t["picks"], "placeSpeciesPairs": len(t["pairs"]), "species": len(t["species"]),
                  "placesWithOne": len(t["places"]), "picksGbifCouldNotCheck": t["unchecked"],
                  "speciesNames": sorted(name[x] for x in t["species"])}
    out["graphFinds"] = sorted(found, key=lambda f: (f["place"], GROUPS.index(f["group"]), f["rank"]))
    return out


def ahead(full: Store, caps: dict[int, Store], entries: list[Entry], m: dict, names: list[str]) -> dict:
    """Part 2: species listed after year T, on a T-capsule list for at least one member country before listing."""
    out = {"entries": len(entries), "years": {}}
    full_col = {p: j for p, j in full.places.items()}
    for T, st in caps.items():
        cols, _ = places_of(st, names)
        P = st.Y <= T
        native = possibly_native(st, T)
        scores = {"graph": graph_scores(st, T), **rule_scores(st, T)}
        anywhere = P.any(axis=1)
        rank = {meth: {j: {r: i for i, r in enumerate(top(st, S[:, j], anywhere & ~P[:, j] & ~native[:, j], K_WIDE), 1)}
                       for j in cols} for meth, S in scores.items()}
        row_of = {int(t): i for i, t in enumerate(st.ids)}
        pid = {j: p for p, j in st.places.items()}
        later = [e for e in entries if e.year > T]
        per, rows_out = {k: {meth: 0 for meth in METHODS} for k in (K, K_WIDE)}, []
        flags = {k: {meth: 0 for meth in METHODS} for k in (K, K_WIDE)}
        eligible = present = matched = 0
        for e in later:
            rows = [row_of[int(full.ids[r])] for r in m[e.key]["rows"] if int(full.ids[r]) in row_of]
            matched += bool(m[e.key]["rows"])
            if not any(P[r].any() for r in rows):
                continue
            present += 1
            # a candidate place: not yet recorded there under any matched name, and not flagged as possibly native there
            cand = [j for j in cols if not any(P[r, j] for r in rows) and any(not native[r, j] for r in rows if P[r].any())]
            if not cand:
                continue
            eligible += 1
            row = {"species": e.name, "listed": e.year, "regulation": e.regulation, "lists": e.lists,
                   "candidateIn": len(cand), "alreadyIn": sum(any(P[r, j] for r in rows) for j in cols)}
            for k in (K, K_WIDE):
                for meth in METHODS:
                    hit = sorted((min(rank[meth][j].get(r, 10**9) for r in rows), st.pname[j], j) for j in cand)
                    hit = [(rk, nm, j) for rk, nm, j in hit if rk <= k]
                    per[k][meth] += bool(hit)
                    flags[k][meth] += len(hit)
                    if k == K:
                        row[meth] = len(hit)
                        if meth == "graph":
                            row["graphPlaces"] = []
                            for rk, nm, j in hit:
                                fr = [full.Y[r, full_col[pid[j]]] for r in m[e.key]["rows"]]
                                first = min(fr) if fr else np.inf
                                row["graphPlaces"].append({"place": nm, "rank": rk,
                                                           "firstRecorded": int(first) if np.isfinite(first) else None})
            rows_out.append(row)
        out["years"][str(T)] = {
            "listedAfter": len(later), "matched": matched, "recordedSomewhere": present, "eligible": eligible,
            "places": len(cols),
            "flagged": {str(k): per[k] for k in (K, K_WIDE)}, "flags": {str(k): flags[k] for k in (K, K_WIDE)},
            # description, not a test: in how many of the member countries each method's flagged species already were
            "medianAlreadyIn": {meth: _median([r["alreadyIn"] for r in rows_out if r[meth]]) for meth in METHODS},
            "species": sorted(rows_out, key=lambda r: (r["listed"], r["species"])),
        }
    return out


def _median(v: list[int]) -> float | None:
    return float(np.median(v)) if v else None


def parity(caps: dict[int, Store], places=(86, 80, 67), k: int = K) -> dict:
    """The array version of the watch list must give the same top k as queries/watchlist.cypher in Relate."""
    q = (C.QUERIES / "watchlist.cypher").read_text(encoding="utf-8")
    out = {}
    for T, st in caps.items():
        conn = relate.connect(str(C.DATA / "capsules" / f"{T}.rl"), read_only=True)
        G, P, native = graph_scores(st, T), st.Y <= T, possibly_native(st, T)
        same = 0
        for p in places:
            rows = conn.execute(q, {"place": p, "asOf": T, "limit": k + 60, "group": None, "fine": None}).fetchall()
            want = [int(r["id"]) for r in rows if not r["possiblyNative"]][:k]
            j = st.places[p]
            got = [int(st.ids[r]) for r in top(st, G[:, j], P.any(axis=1) & ~P[:, j] & ~native[:, j], k)]
            same += got == want
        conn.close()
        out[str(T)] = {"places": len(places), "identical": same}
    return out


def _versus(g: int, size: int, nb: int) -> str:
    """How the graph's count compares with the two rules', in words."""
    if g > size and g > nb:
        return f"more than the neighbour rule ({nb}) and the size rule ({size})"
    if g < size and g < nb:
        return f"fewer than the neighbour rule ({nb}) and the size rule ({size})"
    parts = [f"{'fewer than' if g < x else 'more than' if g > x else 'as many as'} the {n} rule ({x})"
             for n, x in (("neighbour", nb), ("size", size))]
    return " and ".join(parts)


def headline(res: dict) -> str:
    """The one sentence, built from the numbers so it cannot drift from them."""
    a = res["ahead"]["eu"]["years"]["2000"]
    g, sz, nb = (a["flagged"][str(K)][m] for m in METHODS)
    e = res["today"]["eppo"]
    gp, sp, np_ = (e[m]["placeSpeciesPairs"] for m in METHODS)
    def how(x: int, rules: tuple[int, int]) -> str:
        if x > max(rules):
            return "better than both simple rules"
        if x < rules[1]:
            return "less well than the simple \u201calready in your neighbours\u201d rule"
        return "about as well as the simple rules"
    eu, eppo = how(g, (sz, nb)), how(gp, (sp, np_))
    joint = "and" if (g > max(sz, nb)) == (gp > max(sp, np_)) else "but"
    return (f"Checked after the fact against official watch lists, STOWAWAY's lists match the EU's list of invasive alien "
            f"species of Union concern {eu} (from records up to 2000, their top {K} named {g} of the {a['eligible']} "
            f"species the EU listed from 2016 on for at least one member state, against {nb} for the neighbour rule and "
            f"{sz} for the size rule), {joint} match EPPO's A1, A2 and Alert lists of plant pests {eppo.replace(' simple rules', '')} "
            f"({gp} place-and-pest pairs on today's sealed lists for EPPO's member countries, against {np_} and {sp} for the same two rules).")
