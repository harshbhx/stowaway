"""Beyond the obvious, and which groups the lists favour (results/BEYOND.md).

Exploratory and post-hoc: defined after the registered test ran; it changes nothing in it. It answers two questions
an expert asked of the sealed lists:

  A. The neighbour rule scores a species by how many places in the same world region already have it, which is
     "already established in the surrounding countries". For each of the 30 registered places and each test year,
     the graph's top k is split into picks the neighbour rule's top k also holds ("obvious") and picks it does not
     ("graph only"); the neighbour rule's own picks are split the same way ("neighbour only"). Grading is the
     registered grading: first recorded there in the next ten years.
  B. Do the lists prefer some taxonomic groups (plant pests, say) over what actually arrives? The data holds a
     taxonomic group per species, not "pest", so groups are compared.
  C. Routes within and between continents. Prompted by Dr Hanno Seebens (FirstRecords) who doubted routes between
     continents can be read from first records alone. The graph's top 100 are split by where the strongest route
     into the pick starts: same continent as the place, or another one.
  D. A climate proxy (latitude.py). The model has no climate input; an ecologist doubted two of Austria's insect picks
     for that reason. Each pick is split by whether GBIF holds the species, before the cutoff year, anywhere within the
     band of latitudes the place spans (read from the committed results/latitude-check.json, never the network).

It reuses robustness.Frame (the places and the grading), model.learn_routes and model.graph_score (via Frame.graph)
and the neighbour rule in model.neighbour_rule. The numpy twin is used, which gives the same top 100 as Relate.
"""
from __future__ import annotations

import json
import time

import numpy as np
import pandas as pd

from . import config as C
from . import model
from .data import Data
from .robustness import Frame

YEARS = C.TEST_YEARS
KS = (100, 20)
PARTS = ("obvious", "graphOnly", "neighbourOnly")
BOOT = 10_000
SEED = 20261209
RECENT = (2014, 2023)
DECADES = [(1994, 2003), (2004, 2013), (2014, 2023)]
FINE_ORDER = ["Insects", "Fungi and oomycetes", "Vascular plants", "Mammals", "Birds", "Fishes", "Molluscs", "Crustaceans",
              "Other aquatic animals and worms", "Algae", "Other"]


def fine_groups(taxa: pd.DataFrame) -> pd.Series:
    """The finest sensible grouping from FirstRecords' own taxonomic group (Fungi, Oomycetes and other SAR together)."""
    g = taxa.taxaGroup.where(taxa.taxaGroup != "", np.where(taxa.kingdom == "Fungi", "Fungi", ""))
    m = {"Insects": "Insects", "Fungi": "Fungi and oomycetes", "SAR": "Fungi and oomycetes", "Vascular plants": "Vascular plants",
         "Mammals": "Mammals", "Birds": "Birds", "Fishes": "Fishes", "Molluscs": "Molluscs", "Crustaceans": "Crustaceans",
         "Other aquatic animals": "Other aquatic animals and worms",
         "Annelids, nematodes, platyhelminthes, and other worms": "Other aquatic animals and worms", "Algae": "Algae"}
    return g.map(m).fillna("Other")


def split_place(sg: np.ndarray, sn: np.ndarray, y: np.ndarray, k: int) -> dict:
    """One place: split the graph's top k and the neighbour rule's top k by whether the other rule also has the pick.

    sg, sn: graph and neighbour scores over the place's candidates; y: arrived in the next ten years.
    Returns, per part, the candidate positions ("pos"), and the picks and hits. Ties break as in Frame.hits.
    """
    tg = np.argsort(-sg, kind="stable")[:k]
    tn = np.argsort(-sn, kind="stable")[:k]
    both = np.intersect1d(tg, tn)
    parts = {"obvious": both, "graphOnly": np.setdiff1d(tg, tn), "neighbourOnly": np.setdiff1d(tn, tg)}
    out = {p: {"pos": v, "picks": int(len(v)), "hits": int(y[v].sum())} for p, v in parts.items()}
    out["graphAll"] = {"pos": tg, "picks": int(len(tg)), "hits": int(y[tg].sum())}
    out["neighbourAll"] = {"pos": tn, "picks": int(len(tn)), "hits": int(y[tn].sum())}
    return out


def rate(picks: float, hits: float) -> float | None:
    return None if picks == 0 else 100.0 * hits / picks


def _boot(rows: list[dict], rng: np.random.Generator) -> dict:
    """Bootstrap over places (or place-years): resample units, recompute pooled hits per 100 for each part."""
    n = len(rows)
    pick = rng.integers(0, n, size=(BOOT, n))
    res = {}
    for p in PARTS + ("graphAll", "neighbourAll"):
        pk = np.array([r[p]["picks"] for r in rows], dtype=float)
        ht = np.array([r[p]["hits"] for r in rows], dtype=float)
        P, H = pk[pick].sum(axis=1), ht[pick].sum(axis=1)
        ok = P > 0
        v = 100 * H[ok] / P[ok]
        res[p] = {"ci": [float(np.percentile(v, 2.5)), float(np.percentile(v, 97.5))], "bootOk": float(ok.mean())}
    # graph-only minus neighbour-only, resampled together
    pg = np.array([r["graphOnly"]["picks"] for r in rows], float); hg = np.array([r["graphOnly"]["hits"] for r in rows], float)
    pn = np.array([r["neighbourOnly"]["picks"] for r in rows], float); hn = np.array([r["neighbourOnly"]["hits"] for r in rows], float)
    Pg, Hg, Pn, Hn = pg[pick].sum(1), hg[pick].sum(1), pn[pick].sum(1), hn[pick].sum(1)
    ok = (Pg > 0) & (Pn > 0)
    diff = 100 * Hg[ok] / Pg[ok] - 100 * Hn[ok] / Pn[ok]
    res["graphOnlyMinusNeighbourOnly"] = {"ci": [float(np.percentile(diff, 2.5)), float(np.percentile(diff, 97.5))]}
    return res


def _pool(rows: list[dict]) -> dict:
    out = {}
    for p in PARTS + ("graphAll", "neighbourAll"):
        pk, ht = sum(r[p]["picks"] for r in rows), sum(r[p]["hits"] for r in rows)
        out[p] = {"picks": pk, "hits": ht, "per100": rate(pk, ht)}
    return out


def beyond_obvious(d: Data, frames: dict[int, Frame], rng: np.random.Generator) -> dict:
    res = {"places": {str(T): len(f.places) for T, f in frames.items()}, "k": {}}
    examples = []
    for k in KS:
        per_year, units = {}, []
        for T, f in frames.items():
            G = f.graph()
            rows = []
            for b, idx, y in zip(f.places, f.idx, f.y):
                r = split_place(G[idx, b], f.neighbour[idx, b], y, k)
                rank = {int(pos): n + 1 for n, pos in enumerate(np.argsort(-G[idx, b], kind="stable")[:k])}
                r["place"] = int(d.regions.id.iloc[b])
                r["name"] = d.regions.name.iloc[b]
                r["year"] = T
                if k == 20:
                    for pos in r["graphOnly"]["pos"]:
                        if y[pos]:
                            t = int(idx[pos])
                            examples.append({"species": d.taxa.name.iloc[t], "group": d.taxa.taxaGroup.iloc[t] or "(none)", "place": r["name"],
                                             "listYear": T, "firstRecorded": int(d.Y[t, b]), "graphRank": rank[int(pos)]})
                rows.append(r)
            units += rows
            per_year[str(T)] = {**_pool(rows), "ci": _boot(rows, rng),
                                "perPlace": [{"id": r["place"], "name": r["name"], **{p: {"picks": r[p]["picks"], "hits": r[p]["hits"]} for p in PARTS}} for r in rows]}
        res["k"][str(k)] = {"years": per_year, "pooled": {**_pool(units), "ci": _boot(units, rng)}}
    examples.sort(key=lambda e: (e["graphRank"], e["listYear"], e["place"]))
    res["examples"] = examples[:12]
    res["exampleCount"] = len(examples)
    return res


def group_shares(d: Data, frames: dict[int, Frame], continent: str | None = None) -> dict:
    """Back-test: group make-up of the graph's and the neighbour rule's top 100 against the species that arrived."""
    fine = fine_groups(d.taxa).to_numpy()
    sh = lambda v: {g: int((v == g).sum()) for g in FINE_ORDER}
    tot = {m: {g: 0 for g in FINE_ORDER} for m in ("graphPicks", "graphHits", "neighbourPicks", "neighbourHits", "arrivals", "candidates")}
    years = {}
    for T, f in frames.items():
        G = f.graph()
        cur = {m: {g: 0 for g in FINE_ORDER} for m in tot}
        for b, idx, y in zip(f.places, f.idx, f.y):
            if continent and d.regions.continent.iloc[b] != continent:
                continue
            for name, S in (("graph", G), ("neighbour", f.neighbour)):
                o = np.argsort(-S[idx, b], kind="stable")[:100]
                for g, c in sh(fine[idx[o]]).items():
                    cur[name + "Picks"][g] += c
                for g, c in sh(fine[idx[o][y[o]]]).items():
                    cur[name + "Hits"][g] += c
            for g, c in sh(fine[idx[y]]).items():
                cur["arrivals"][g] += c
            for g, c in sh(fine[idx]).items():
                cur["candidates"][g] += c
        years[str(T)] = cur
        for m in tot:
            for g in FINE_ORDER:
                tot[m][g] += cur[m][g]
    return {"groups": FINE_ORDER, "years": years, "pooled": tot}


CONT_ORDER = ("same continent", "other continent")
DIST_ORDER = ("under 1,500 km", "1,500 to 5,000 km", "over 5,000 km")
SHARE_ORDER = ("mostly same continent", "mostly other continents")


def _km(lat: np.ndarray, lon: np.ndarray, a: int, b: int) -> float:
    h = np.sin((lat[b] - lat[a]) / 2) ** 2 + np.cos(lat[a]) * np.cos(lat[b]) * np.sin((lon[b] - lon[a]) / 2) ** 2
    return float(6371.0 * 2 * np.arcsin(np.sqrt(h)))


def classify_pick(c: np.ndarray, b: int, cont: np.ndarray, lat: np.ndarray, lon: np.ndarray):
    """Where does a pick's score come from? c = each source region's contribution to the score at place b.

    Returns (strongest, distance, share) labels, or None when no route contributes."""
    total = float(c.sum())
    if total <= 0:
        return None
    a = int(np.argmax(c))
    dist = _km(lat, lon, a, b)
    same = float(c[cont == cont[b]].sum()) / total
    return ("same continent" if cont[a] == cont[b] else "other continent",
            DIST_ORDER[0] if dist < 1500 else (DIST_ORDER[1] if dist < 5000 else DIST_ORDER[2]),
            SHARE_ORDER[0] if same >= 0.5 else SHARE_ORDER[1])


def _tally(cells: dict, kind: str, key: str, hit: bool) -> None:
    cell = cells.setdefault(kind, {}).setdefault(key, [0, 0])
    cell[0] += 1
    cell[1] += int(hit)


def continents(d: Data, frames: dict[int, Frame]) -> dict:
    """C. The graph's top 100 per registered place, split by the continent of the strongest route (see module doc).

    A source's contribution to a pick is its weight times -log1p(-q), q the learned route chance, which is what the
    graph score adds up. Picks with no route at all are counted apart ("no route")."""
    cont = d.regions.continent.to_numpy()
    lat = np.radians(d.regions.lat.to_numpy(dtype=float))
    lon = np.radians(d.regions.lon.to_numpy(dtype=float))
    years, pooled = {}, {}
    for T in YEARS:
        f = frames[T]
        R = model.learn_routes(d, T)
        W = model.weights(d, T)
        G = model.graph_score(d, R, T)
        lq = -np.log1p(-np.clip(np.round(R.q, 6), 0.0, C.Q_CAP))
        cells: dict = {}
        picks = hits = 0
        for b, idx, y in zip(f.places, f.idx, f.y):
            for pos in np.argsort(-G[idx, b], kind="stable")[:100]:
                t = idx[pos]
                lab = classify_pick(W[t] * lq[d.group_idx[t], :, b], int(b), cont, lat, lon)
                hit = bool(y[pos])
                picks += 1
                hits += hit
                if lab is None:
                    _tally(cells, "strongest", "no route", hit)
                    continue
                for kind, key in zip(("strongest", "distance", "share"), lab):
                    _tally(cells, kind, key, hit)
        years[str(T)] = {"places": len(f.places), "picks": picks, "hits": hits, "per100": 100.0 * hits / picks, "cells": cells}
        for kind, cs in cells.items():
            for key, (n, h) in cs.items():
                tt = pooled.setdefault(kind, {}).setdefault(key, [0, 0])
                tt[0] += n
                tt[1] += h
    return {"years": years, "pooled": pooled, "order": {"strongest": list(CONT_ORDER), "distance": list(DIST_ORDER), "share": list(SHARE_ORDER)}}


LAT_ORDER = ("recorded at these latitudes", "not recorded at these latitudes", "no GBIF key")
LAT_LABEL = {"recorded": LAT_ORDER[0], "not recorded": LAT_ORDER[1], "no key": LAT_ORDER[2]}
AUSTRIA_NAMES = ("Acizzia jamatonica", "Rhynchophorus ferrugineus")


def latitudes(d: Data, frames: dict[int, Frame]) -> dict:
    """D. The graph's top 100 per registered place, split by the latitude proxy (see module doc and latitude.py)."""
    from . import latitude as L
    chk = L.Check()
    ranges = L.place_ranges(d)
    band = {b: L.abs_band(ranges[b][0], ranges[b][1], chk.margin) for b in {b for f in frames.values() for b in f.places}}
    years, pooled = {}, {}
    for T, f in frames.items():
        cells: dict = {}
        picks = hits = 0
        picked = L.top_picks(d, {T: f})
        for _, b, t, hit in picked:
            picks += 1
            hits += hit
            _tally(cells, "band", LAT_LABEL[chk.flag(d, t, T, band[b])], hit)
        years[str(T)] = {"places": len(f.places), "picks": picks, "hits": hits, "per100": 100.0 * hits / picks, "cells": cells}
        for kind, cs in cells.items():
            for key, (n, h) in cs.items():
                tt = pooled.setdefault(kind, {}).setdefault(key, [0, 0])
                tt[0] += n
                tt[1] += h
    aus = []   # the validation case: Austria's live (2023) insect list
    for rank, b, t in L.live_austria(d):
        n = chk.count(d, t, 2023, band[b])
        aus.append({"rank": rank, "taxon": int(d.taxa.id[t]), "name": d.taxa.name[t], "count": n, "flag": LAT_LABEL[chk.flag(d, t, 2023, band[b])]})
    ab = [b for b in band if d.regions.name[b] == "Austria"][0]
    return {"years": years, "pooled": pooled, "order": {"band": list(LAT_ORDER)},
            "settings": {"marginDegrees": chk.margin, "minRecords": chk.min_records, "firstYear": chk.doc["firstYear"], "queryCache": "results/latitude-check.json",
                         "cached": chk.doc["date"], "counts": len(chk.doc["counts"])},
            "bands": {str(int(d.regions.id[b])): {"name": d.regions.name[b], "min": round(ranges[b][0], 2), "max": round(ranges[b][1], 2), "abs": list(band[b]), "source": ranges[b][2]}
                      for b in sorted(band)},
            "austria": {"band": list(band[ab]), "year": 2023, "list": "insects", "rows": aus,
                        "notRecorded": sum(r["flag"] == LAT_ORDER[1] for r in aus), "n": len(aus)}}


def today(d: Data) -> dict:
    """Germany's sealed top 20, and what was first recorded in Germany and its world region 2014 to 2023."""
    fc = json.loads((C.RESULTS / "forecasts-2023.json").read_text(encoding="utf-8"))
    fine = fine_groups(d.taxa)
    tid = {int(t): i for i, t in enumerate(d.taxa.id)}
    de = int(d.regions.index[d.regions.name == "Germany"][0])
    de_id = int(d.regions.id.iloc[de])
    assert fc["places"][str(de_id)]["name"] == "Germany"
    count = lambda ix: {g: int((fine.iloc[list(ix)] == g).sum()) for g in FINE_ORDER}
    germany = next(x for x in fc["lists"] if x["place"] == de_id and x["group"] == "all")
    top = [{"species": d.taxa.name.iloc[tid[s]], "group": d.taxa.taxaGroup.iloc[tid[s]] or "(none)", "fine": fine.iloc[tid[s]], "score": sc}
           for s, sc in germany["picks"]]
    sub = d.regions.subregion.iloc[de]
    in_sub = np.where(d.regions.subregion.to_numpy() == sub)[0]
    Y = d.Y
    dec = {}
    for lo, hi in DECADES:
        de_new = np.where((Y[:, de] >= lo) & (Y[:, de] <= hi))[0]
        t_idx, _ = np.where((Y[:, in_sub] >= lo) & (Y[:, in_sub] <= hi))
        dec[f"{lo}-{hi}"] = {"germany": count(de_new), "germanyN": int(len(de_new)),
                             "subregion": count(t_idx), "subregionN": int(len(t_idx))}
    # all sealed top-20 "all" lists, every place
    all_top = [tid[s] for x in fc["lists"] if x["group"] == "all" for s, _ in x["picks"]]
    return {"germany": {"id": de_id, "top20": top, "top20Groups": count([tid[s] for s, _ in germany["picks"]])},
            "subregion": {"name": sub, "places": int(len(in_sub))},
            "decades": dec, "allLists": {"picks": len(all_top), "groups": count(all_top)}, "window": list(RECENT)}


def run(d: Data) -> dict:
    t0 = time.time()
    frames = {T: Frame(d, T) for T in YEARS}
    rng = np.random.default_rng(SEED)
    card = json.loads((C.RESULTS / "scorecard.json").read_text(encoding="utf-8"))
    res = {"note": "Exploratory and post-hoc: defined after the registered test. Numpy twin; same top 100 as Relate.",
           "years": list(YEARS), "seed": SEED, "bootstrap": BOOT, "beyond": beyond_obvious(d, frames, rng),
           "groups": group_shares(d, frames), "groupsEurope": group_shares(d, frames, "Europe"), "today": today(d),
           "continents": continents(d, frames), "latitudes": latitudes(d, frames)}
    for T in YEARS:   # the split must add back up to the registered numbers before anything else is trusted
        y100 = res["beyond"]["k"]["100"]["years"][str(T)]
        assert abs(y100["graphAll"]["per100"] - card["years"][str(T)]["relate"]["p100"]) < 1e-9, T
        for m, key in (("graphAll", "graph"), ("neighbourAll", "neighbour")):
            assert y100[m]["picks"] == 100 * len(frames[T].places), (T, m)
        s = y100
        assert s["obvious"]["picks"] + s["graphOnly"]["picks"] == s["graphAll"]["picks"]
        assert s["obvious"]["hits"] + s["graphOnly"]["hits"] == s["graphAll"]["hits"]
        assert s["obvious"]["picks"] + s["neighbourOnly"]["picks"] == s["neighbourAll"]["picks"]
        assert abs(y100["neighbourAll"]["per100"] - float(frames[T].hits(frames[T].neighbour).mean())) < 1e-9, T
    for T in YEARS:   # C: the continent split must add back to the registered per-100 numbers too
        c = res["continents"]["years"][str(T)]
        assert abs(c["per100"] - card["years"][str(T)]["relate"]["p100"]) < 1e-9, T
        for kind in ("strongest", "distance", "share"):
            n = sum(v[0] for v in c["cells"][kind].values())
            h = sum(v[1] for v in c["cells"][kind].values())
            if kind == "strongest":
                assert (n, h) == (c["picks"], c["hits"]), (T, kind)
            else:   # those with no route sit in "strongest" only
                nr = c["cells"]["strongest"].get("no route", [0, 0])
                assert (n, h) == (c["picks"] - nr[0], c["hits"] - nr[1]), (T, kind)
    for T in YEARS:   # D: the latitude split must add back to the registered per-100 numbers as well
        c = res["latitudes"]["years"][str(T)]
        assert abs(c["per100"] - card["years"][str(T)]["relate"]["p100"]) < 1e-9, T
        assert c["picks"] == 100 * len(frames[T].places), T
        assert (sum(v[0] for v in c["cells"]["band"].values()), sum(v[1] for v in c["cells"]["band"].values())) == (c["picks"], c["hits"]), T
    res["seconds"] = round(time.time() - t0, 1)
    print(f"beyond: {res['seconds']:.0f}s")
    return res


def _cell(x: dict) -> str:
    return "n/a" if x["per100"] is None else f"{x['per100']:.1f} ({x['hits']}/{x['picks']})"


def _ci(c: dict) -> str:
    return f"{c['ci'][0]:.1f} to {c['ci'][1]:.1f}"


def pct(n: int, tot: int) -> str:
    return "0" if tot == 0 else f"{100 * n / tot:.0f}%"


def render(r: dict) -> str:
    ys = [str(T) for T in r["years"]]
    L = ["# Beyond the obvious, and which groups the lists favour", "",
         "**Exploratory and post-hoc.** This was defined after the registered test ran. It is not part of the "
         "pre-registration and changes nothing in it: the registered test, its settings, [`docs/PREREG.md`](../docs/PREREG.md) "
         "and every hashed file in `results/` are untouched.", "",
         "It answers two points a reviewer raised after reading Germany's top five: that the "
         "species all have recent records in Germany (usually casual ones), that this is not surprising because they are already "
         "established in the surrounding countries, and that the algorithm seems to prefer plant pests.", "",
         "## A. Beyond the obvious", "",
         "**Method.** The registered back-test, unchanged: the graph as known at the end of 1990 and of 2000, the 30 places with the most "
         "records up to that year, graded on first records in the next ten years. For each place the graph's top k is split into picks "
         "the neighbour rule's top k also holds (**obvious**) and picks it does not (**graph only**). The neighbour rule's own picks "
         "that the graph's top k lacks are **neighbour only**. The neighbour rule is the registered one: the number of places in the "
         "same world region that already have the species. A cell is *hits per 100 picks (hits/picks)*; the counts are the number of "
         "picks and of those that were first recorded there in the next ten years. Intervals are 95% bootstrap intervals over places "
         f"({r['bootstrap']:,} resamples, seed {r['seed']}; pooled rows resample place-years). The split adds back up to the registered "
         "result, and the run stops if it does not.", ""]
    for k in ("100", "20"):
        blk = r["beyond"]["k"][k]
        L += [f"### Top {k}", "", "| Part | " + " | ".join(ys) + " | Pooled | Pooled 95% interval |", "| --- | " + " | ".join("---:" for _ in ys) + " | ---: | ---: |"]
        labels = {"obvious": "Obvious (both rules pick it)", "graphOnly": "Graph only", "neighbourOnly": "Neighbour only",
                  "graphAll": "All graph picks", "neighbourAll": "All neighbour picks"}
        for p, lab in labels.items():
            L.append(f"| {lab} | " + " | ".join(_cell(blk["years"][y][p]) for y in ys) + f" | {_cell(blk['pooled'][p])} | {_ci(blk['pooled']['ci'][p])} |")
        dd = blk["pooled"]["ci"]["graphOnlyMinusNeighbourOnly"]
        L += ["", f"Graph only minus neighbour only, pooled: interval {dd['ci'][0]:+.1f} to {dd['ci'][1]:+.1f} hits per 100.", ""]
        for y in ys:
            L.append(f"- {y}: graph only 95% interval {_ci(blk['years'][y]['ci']['graphOnly'])}; obvious {_ci(blk['years'][y]['ci']['obvious'])}; "
                     f"neighbour only {_ci(blk['years'][y]['ci']['neighbourOnly'])}.")
        L.append("")
    ex = r["beyond"]["examples"]
    L += [f"### Some graph-only hits (top 20, {r['beyond']['exampleCount']} in all)", "",
          "Best-ranked first. Each was in the graph's top 20 for the place, not in the neighbour rule's top 20, and was first recorded there within ten years of the list year.", "",
          "| Species | Group | Place | List year | First recorded | Graph rank |", "| --- | --- | --- | ---: | ---: | ---: |"]
    L += [f"| *{e['species']}* | {e['group']} | {e['place']} | {e['listYear']} | {e['firstRecorded']} | {e['graphRank']} |" for e in ex]
    L += [""]
    L += ["## B. Which groups do the lists favour?", "",
          "FirstRecords gives each species a taxonomic group, not 'plant pest', so the data cannot tell a plant pest from any other insect, fungus "
          "or plant. Groups here are FirstRecords' own (fungi and oomycetes pooled: FirstRecords files the oomycetes under SAR, and species "
          "with no group but kingdom Fungi count as fungi). 'Arrivals' are all species first recorded in a scored place in the next ten years "
          "that could have been picked (the registered candidate set).", "",
          "### Back-test: make-up of the picks and of what arrived (pooled over 1990 and 2000, 30 places each)", ""]
    L += _group_table(r["groups"])
    eu = r["groupsEurope"]
    L += ["", "The same, for the scored places in Europe only (the region of Germany):", ""] + _group_table(eu)
    L += ["", "Per year, all places:", ""]
    g = r["groups"]
    for y in ys:
        c = g["years"][y]
        L.append(f"- {y}: " + "; ".join(f"{grp} picks {pct(c['graphPicks'][grp], sum(c['graphPicks'].values()))} vs arrivals {pct(c['arrivals'][grp], sum(c['arrivals'].values()))}" for grp in g["groups"]))
    t = r["today"]
    de = t["germany"]
    L += ["", "### Today's sealed lists: Germany", "",
          "Germany's top 20 (the 'all groups' list in [`forecasts-2023.json`](forecasts-2023.json)):", "",
          "| # | Species | FirstRecords group |", "| ---: | --- | --- |"]
    L += [f"| {i + 1} | *{x['species']}* | {x['group']} |" for i, x in enumerate(de["top20"])]
    ndp = sum(de["top20Groups"].values())
    dk = list(t["decades"])
    hd = " | ".join(f"Germany {k}" for k in dk) + " | " + " | ".join(f"{t['subregion']['name']} {k}" for k in dk)
    L += ["", "Group make-up of Germany's top 20, of first records in Germany and in its world region by decade (place-species pairs; "
          "the region has " + str(t['subregion']['places']) + " places), and of every sealed top-20 list (all groups, every place):", "",
          f"| Group | Germany top 20 (n={ndp}) | {hd} | All sealed top-20 lists (n={t['allLists']['picks']:,}) |",
          "| --- | ---: | " + " | ".join("---:" for _ in dk) + " | " + " | ".join("---:" for _ in dk) + " | ---: |"]
    for grp in g["groups"]:
        cells = [f"{t['decades'][k]['germany'][grp]} ({pct(t['decades'][k]['germany'][grp], t['decades'][k]['germanyN'])})" for k in dk]
        cells += [f"{t['decades'][k]['subregion'][grp]} ({pct(t['decades'][k]['subregion'][grp], t['decades'][k]['subregionN'])})" for k in dk]
        L.append(f"| {grp} | {de['top20Groups'][grp]} ({pct(de['top20Groups'][grp], ndp)}) | " + " | ".join(cells)
                 + f" | {t['allLists']['groups'][grp]:,} ({pct(t['allLists']['groups'][grp], t['allLists']['picks'])}) |")
    L.append("| n | " + f"{ndp} | " + " | ".join(str(t['decades'][k]['germanyN']) for k in dk) + " | " + " | ".join(str(t['decades'][k]['subregionN']) for k in dk) + " | |")
    L += ["", "Records from the last decade are few (the registered test already treats post-2010 records as thin) and, in Germany, mostly marine invertebrates "
          "and algae. Whether that is what arrives or what gets reported and compiled first, the data cannot say. So 2014 to 2023 says little about insects or plants; the two earlier decades are the better guide to what arrives on land.", ""]
    L += _render_continents(r)
    L += _render_latitudes(r)
    return "\n".join(L) + "\n"


def _c_cell(c: list | None) -> str:
    return "n/a" if not c or not c[0] else f"{100 * c[1] / c[0]:.1f} ({c[1]}/{c[0]})"


def _render_continents(r: dict) -> list[str]:
    ys = [str(T) for T in r["years"]]
    c = r["continents"]
    nb = r["beyond"]["k"]["100"]["pooled"]["neighbourAll"]["per100"]
    L = ["", "## C. Routes within and between continents", "",
         "**Exploratory and post-hoc, like the rest of this file.** Prompted by Dr Hanno Seebens (Ecological Informatics Group, Justus-Liebig "
         "University Giessen; co-author of FirstRecords), who said that predicting routes between continents likely needs "
         "more information than first records only, and that the approach can only be judged against held-out data. This is that check.", "",
         "**Method.** The registered back-test, unchanged: the same graph top 100 for each of the 30 places and both test years, graded the same way. "
         "Each pick is split by its strongest route: the source region contributing most to the pick's score (the source's weight times the route's "
         "learned chance, as the score adds them up). *Same continent* means that source is on the place's continent. The same picks are also split "
         "by the great-circle distance from the source to the place, and by whether most of the score comes from same-continent sources. "
         "Cells are *hits per 100 picks (hits/picks)*. The parts add back up to the registered result, and the run stops if they do not.", ""]
    def table(kind, labels, title):
        out = [f"| {title} | " + " | ".join(ys) + " | Pooled |", "| --- | " + " | ".join("---:" for _ in ys) + " | ---: |"]
        for lab in labels:
            cells = [c["years"][y]["cells"][kind].get(lab) for y in ys]
            pooled = c["pooled"][kind].get(lab)
            out.append(f"| {lab} | " + " | ".join(_c_cell(x) for x in cells) + f" | {_c_cell(pooled)} |")
        return out + [""]
    L += table("strongest", c["order"]["strongest"], "Strongest route starts")
    L += table("distance", c["order"]["distance"], "Distance from that source")
    L += table("share", c["order"]["share"], "Where most of the score comes from")
    ps = c["pooled"]["strongest"]
    same, other = ps["same continent"], ps["other continent"]
    L += [f"When the strongest route starts on the same continent as the place, {100 * same[1] / same[0]:.1f} picks in 100 were first recorded there "
          f"within ten years ({same[1]}/{same[0]}); when it starts on another continent, {100 * other[1] / other[0]:.1f} in 100 ({other[1]}/{other[0]}). "
          f"The neighbour rule, which has no routes at all, scores {nb:.1f} in 100 pooled.", "",
          "So routes between continents add little over the simple rule, and routes within a continent carry most of the graph's value. "
          "The data is first records only, which supports Dr Seebens' view that between continents it likely needs more information.", ""]
    return L


def _render_latitudes(r: dict) -> list[str]:
    ys = [str(T) for T in r["years"]]
    c, st = r["latitudes"], r["latitudes"]["settings"]
    nb = r["beyond"]["k"]["100"]["pooled"]["neighbourAll"]["per100"]
    nby = {y: r["beyond"]["k"]["100"]["years"][y]["neighbourAll"]["per100"] for y in ys}
    L = ["", "## D. A climate proxy: recorded at the place's latitudes?", "",
         "**Exploratory and post-hoc, like the rest of this file.** An invasion ecologist said that two of Austria's top insect picks, the mimosa psyllid "
         "and the red palm weevil, are unlikely there: both are spreading in the Mediterranean countries next door, but Austria's climate does not suit them. "
         "The model has no climate input. This tests a crude, explainable proxy.", "",
         f"**Method.** The registered back-test, unchanged: the same graph top 100 for each of the 30 places and both test years, graded the same way. "
         f"Each pick is flagged *recorded at these latitudes* when GBIF holds at least {st['minRecords']} occurrences of the species with coordinates and no geospatial "
         f"issue, dated from {st['firstYear']} up to the forecast's cutoff year (so nothing after the cutoff is counted; records with no year drop out), "
         f"anywhere inside the band of latitudes the place spans, padded by {st['marginDegrees']:g} degrees each side. The band is counted in either hemisphere "
         "(a place at 47 degrees north also counts records between 45 and 49 degrees south), because climate is roughly symmetric. "
         "The place's band is the minimum and maximum latitude of its Natural Earth polygon (the one the pipeline already placed it with; a few countries "
         "use several named pieces, see `place_ranges` in `latitude.py`); the 16 places Natural Earth has no polygon for have only an approximate centroid, "
         "so their band is that centroid plus and minus the margin. The species is looked up by its accepted GBIF key (`results/gbif-accepted.json`, "
         f"else GBIF's species API). The margin and the minimum count were fixed before any outcome was looked at, and the split is post-hoc anyway. "
         f"Every answer is cached in `results/latitude-check.json` ({st['counts']:,} counts, fetched {st['cached']}); this section reads only that file. "
         "Cells are *hits per 100 picks (hits/picks)*. The parts add back up to the registered result, and the run stops if they do not.", ""]
    out = [f"| Picks | " + " | ".join(ys) + " | Pooled |", "| --- | " + " | ".join("---:" for _ in ys) + " | ---: |"]
    for lab in c["order"]["band"]:
        out.append(f"| {lab} | " + " | ".join(_c_cell(c["years"][y]["cells"]["band"].get(lab)) for y in ys) + f" | {_c_cell(c['pooled']['band'].get(lab))} |")
    out.append("| Neighbour rule, for comparison | " + " | ".join(f"{nby[y]:.1f}" for y in ys) + f" | {nb:.1f} |")
    L += out + [""]
    ps = c["pooled"]["band"]
    rec, nrec = ps.get(LAT_ORDER[0]), ps.get(LAT_ORDER[1])
    if rec and nrec:
        L += [f"When the species had been recorded at the place's latitudes before the cutoff, {100 * rec[1] / rec[0]:.1f} picks in 100 were first recorded there "
              f"within ten years ({rec[1]}/{rec[0]}); when it had not, {100 * nrec[1] / nrec[0]:.1f} in 100 ({nrec[1]}/{nrec[0]}). "
              f"The neighbour rule scores {nb:.1f} in 100 pooled.", ""]
    a = c["austria"]
    L += [f"**Austria's live insect list** ({a['n']} species, cutoff {a['year']}, band {a['band'][0]:g} to {a['band'][1]:g} degrees latitude): "
          f"{a['notRecorded']} are flagged *not recorded at these latitudes*.", "",
          "| Rank | Species | GBIF records at these latitudes | Flag |", "| ---: | --- | ---: | --- |"]
    for row in a["rows"]:
        if row["name"] in AUSTRIA_NAMES:
            n = "n/a" if row["count"] is None else f"{row['count']:,}"
            L.append(f"| {row['rank']} | {row['name']} | {n} | {row['flag']} |")
    L += [""]
    return L


def _group_table(g: dict) -> list[str]:
    P = g["pooled"]
    tot = {m: sum(P[m].values()) for m in P}
    L = ["| Group | Graph picks | Neighbour picks | Arrivals | Candidates | Graph hits per 100 picks | Neighbour hits per 100 picks | Arrivals found by graph top 100 |",
         "| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |"]
    for grp in g["groups"]:
        gp, gh, npk, nh = P["graphPicks"][grp], P["graphHits"][grp], P["neighbourPicks"][grp], P["neighbourHits"][grp]
        L.append(f"| {grp} | {gp:,} ({pct(gp, tot['graphPicks'])}) | {npk:,} ({pct(npk, tot['neighbourPicks'])}) | {P['arrivals'][grp]:,} ({pct(P['arrivals'][grp], tot['arrivals'])}) "
                 f"| {P['candidates'][grp]:,} ({pct(P['candidates'][grp], tot['candidates'])}) | {'n/a' if not gp else f'{100*gh/gp:.1f} ({gh}/{gp})'} "
                 f"| {'n/a' if not npk else f'{100*nh/npk:.1f} ({nh}/{npk})'} | {pct(gh, P['arrivals'][grp])} ({gh}/{P['arrivals'][grp]}) |")
    L.append(f"| All | {tot['graphPicks']:,} | {tot['neighbourPicks']:,} | {tot['arrivals']:,} | {tot['candidates']:,} | "
             f"{100 * sum(P['graphHits'].values()) / tot['graphPicks']:.1f} ({sum(P['graphHits'].values())}/{tot['graphPicks']}) | "
             f"{100 * sum(P['neighbourHits'].values()) / tot['neighbourPicks']:.1f} ({sum(P['neighbourHits'].values())}/{tot['neighbourPicks']}) | "
             f"{pct(sum(P['graphHits'].values()), tot['arrivals'])} |")
    return L


def write(d: Data) -> dict:
    r = run(d)
    (C.RESULTS / "beyond.json").write_text(json.dumps(_plain(r), indent=1) + "\n", encoding="utf-8")
    (C.RESULTS / "BEYOND.md").write_text(render(r), encoding="utf-8")
    return r


def _plain(o):
    if isinstance(o, dict):
        return {k: _plain(v) for k, v in o.items() if k != "pos"}
    if isinstance(o, (list, tuple)):
        return [_plain(v) for v in o]
    if isinstance(o, np.generic):
        return o.item()
    return o
