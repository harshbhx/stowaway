"""What the data cannot tell (results/GAPS.md, results/gaps.json).

A list of the things FirstRecords v4.0 and the learned routes cannot support, with the counts behind each, so a
reviewer does not have to find them. Every number is computed here from the data and the route model; none is typed
in. Exploratory: it reads the data, it changes nothing in the registered test.

Pure functions take small tables so the tests can run them on fixtures; `run(d)` feeds them the real data.
"""
from __future__ import annotations

import json

import numpy as np
import pandas as pd

from . import config as C
from .data import Data

FEW = (10, 50)           # "very few first records" thresholds the report counts places under
THIN_ROUTE = 3           # a route resting on fewer than this many observed moves is thin
FROM_YEAR, THIN_FROM = 2000, 2010


def read_raw() -> pd.DataFrame:
    """The raw FirstRecords table, read the way data.load() reads it (every column a string)."""
    from .data import fetch
    return pd.read_csv(fetch()["records"], sep=";", dtype=str, keep_default_na=False, encoding="utf-8",
                       encoding_errors="replace")


def places_by_records(records: pd.DataFrame, regions: pd.DataFrame) -> dict:
    n = records.groupby("region_idx").size().reindex(range(len(regions)), fill_value=0)
    names = regions.name.to_numpy()
    order = n.sort_values(kind="stable")
    return {"places": int(len(regions)), "median": float(n.median()), "max": int(n.max()),
            "fewerThan": {str(k): int((n < k).sum()) for k in FEW},
            "fewest": [{"place": str(names[i]), "records": int(v)} for i, v in order.head(15).items()],
            "fewerThan10": sorted(str(names[i]) for i in n.index[n < 10])}


def records_per_year(records: pd.DataFrame, today: int = C.TODAY) -> dict:
    y = records.year.astype(int)
    per = y[y >= FROM_YEAR].value_counts().reindex(range(FROM_YEAR, today + 1), fill_value=0)
    dec = (y // 10 * 10)[y >= 1900].value_counts().sort_index()
    return {"total": int(len(y)), "perYear": {str(k): int(v) for k, v in per.items()},
            "perDecade": {str(k): int(v) for k, v in dec.items()},
            "before1900": int((y < 1900).sum()), "lastYear": int(y.max()),
            "meanPerYear": {"2000-2009": float(per.loc[2000:2009].mean()), "2010-2019": float(per.loc[2010:2019].mean()),
                            "2020-last": float(per.loc[2020:].mean())},
            "from2010": int((y >= THIN_FROM).sum()), "after2019": int((y >= 2020).sum())}


def species_gaps(taxa: pd.DataFrame, records: pd.DataFrame) -> dict:
    per = records.groupby("taxon_idx").size().reindex(range(len(taxa)), fill_value=0)
    return {"species": int(len(taxa)),
            "noTaxonomicGroup": int((taxa.taxaGroup == "").sum()),
            "noGbifMatch": int((taxa.gbif == "").sum()),
            "inOtherGroup": int((taxa.group == C.OTHER_GROUP).sum()),
            "inOneRegionOnly": int((per == 1).sum()),
            "byGroup": {g: int((taxa.group == g).sum()) for g in C.GROUP_ORDER}}


def raw_gaps(raw: pd.DataFrame) -> dict:
    """What the cleaning step removes or keeps from the raw table, and how concentrated the sources are."""
    n = len(raw)
    no_place = (raw.taxonID == "") | (raw.locationID == "")
    kept = raw[~no_place]
    absent = kept.occurrenceStatus.isin(C.DROP_STATUS)
    low = kept.confidenceFirstRecordEvent.isin(C.DROP_CONFIDENCE)
    year = pd.to_numeric(kept.firstRecordEvent, errors="coerce")
    use = kept[~absent & ~low & year.notna()]
    cite = use.bibliographicCitation.value_counts()
    return {"rows": int(n), "noSpeciesOrPlace": int(no_place.sum()), "absent": int(absent.sum()),
            "lowConfidence": int(low.sum()), "yearNotANumber": int((year.isna() & ~absent & ~low).sum()),
            "rowsUsed": int(len(use)),
            "uncertainStatusKept": int((use.occurrenceStatus == "uncertain").sum()),
            "notMarkedHighConfidence": int((use.confidenceFirstRecordEvent != "high confidence").sum()),
            "yearBefore1500": int((pd.to_numeric(use.firstRecordEvent) < 1500).sum()),
            "sources": int(len(cite)), "topSources": [{"source": str(k), "rows": int(v)} for k, v in cite.head(5).items()],
            "topFiveShare": float(cite.head(5).sum() / max(1, cite.sum())),
            "noDatasetName": int((use.datasetName == "").sum())}


def thin_routes(moved: np.ndarray, q: np.ndarray, as_of: int, learned_until: int) -> dict:
    """Kept routes (q > 0) by how many observed moves they rest on, and places the routes barely reach.

    moved[g, a, b] counts species of group g that were in a ten years before the learning end and were first
    recorded in b in the ten years up to it. A kept route with few moves is mostly the smoothed average.
    """
    kept = q > 0
    m = np.where(kept, moved, 0)
    n_kept = int(kept.sum())
    into = kept.sum(axis=(0, 1))           # kept routes per target place
    backed = (kept & (m >= 1)).sum(axis=(0, 1))
    solid = (kept & (m >= THIN_ROUTE)).sum(axis=(0, 1))
    return {"asOf": as_of, "learnedUntil": learned_until, "routes": n_kept,
            "withNoMoves": int((kept & (m < 1)).sum()),
            f"under{THIN_ROUTE}Moves": int((kept & (m < THIN_ROUTE)).sum()),
            "placesNoIncomingRoute": int((into == 0).sum()),
            "placesNoRouteWithAMove": int((backed == 0).sum()),
            f"placesNoRouteWith{THIN_ROUTE}Moves": int((solid == 0).sum())}


def run(d: Data, raw: pd.DataFrame | None = None) -> dict:
    from .model import learn_routes
    raw = read_raw() if raw is None else raw
    routes = []
    for T in C.CAPSULES:
        r = learn_routes(d, T)
        t = thin_routes(r.moved, r.q, T, r.learned_until)
        t["share"] = t[f"under{THIN_ROUTE}Moves"] / t["routes"]
        routes.append(t)
    return {"note": "Exploratory: reads the data, changes nothing in the registered test.",
            "records": {"cleaned": int(len(d.records)), "places": places_by_records(d.records, d.regions),
                        "perYear": records_per_year(d.records)},
            "species": species_gaps(d.taxa, d.records), "raw": raw_gaps(raw), "routes": routes,
            "routesToday": "The 'today' lists (2023) use the routes learned up to 2010, so they are the 2010 row.",
            "scoredPlaces": 30}


def _n(x: int) -> str:
    return f"{x:,}"


def render(r: dict) -> str:
    pl, yr, sp, raw = r["records"]["places"], r["records"]["perYear"], r["species"], r["raw"]
    L = ["# What the data cannot tell", "",
         "**Exploratory.** A reviewer's list of what FirstRecords v4.0 and the learned routes cannot support, with the count "
         "behind each. Every number is computed from the data by `stowaway gaps`; nothing here changes the registered test. "
         "\"First records\" below are the cleaned ones the model uses: one per species and place, the earliest year, "
         f"{_n(r['records']['cleaned'])} in all.", "",
         "## 1. Places with very few first records", "",
         f"{pl['places']} places have a record. The median place has {pl['median']:,.0f} first records and the largest has "
         f"{_n(pl['max'])}. **{pl['fewerThan']['10']} places have fewer than 10** and **{pl['fewerThan']['50']} have fewer "
         f"than 50**. A route into or out of such a place rests on a handful of species, and the registered test scores only the "
         f"{r['scoredPlaces']} best-recorded places, so nothing here says the lists work for the rest.", "",
         "The 15 places with the fewest:", "", "| Place | First records |", "| --- | ---: |"]
    L += [f"| {p['place']} | {p['records']} |" for p in pl["fewest"]]
    L += ["", "## 2. First records thin out after 2010", "",
          f"The latest first-record year is {yr['lastYear']}. Records per year (first records dated that year):", "",
          "| Decade | First records |", "| --- | ---: |"]
    L += [f"| {k}s | {_n(v)} |" for k, v in yr["perDecade"].items()]
    m = yr["meanPerYear"]
    L += ["", f"Mean per year: {m['2000-2009']:.0f} in 2000 to 2009, {m['2010-2019']:.0f} in 2010 to 2019, {m['2020-last']:.0f} "
          f"from 2020 on. From 2010 on there are {_n(yr['from2010'])} first records and from 2020 on {yr['after2019']}. "
          "The data cannot separate fewer arrivals from slower recording and publishing, and a first record is often "
          "published years after the species arrived. The 2010 capsule and the 2023 lists lean on routes learned up to 2010 and cannot see what has been found since.", "",
          "Records per year from 2000:", "", "| Year | First records |", "| --- | ---: |"]
    L += [f"| {k} | {v} |" for k, v in yr["perYear"].items()]
    L += ["", "## 3. Species without a taxonomic group", "",
          f"{_n(sp['species'])} species have a first record. **{_n(sp['noTaxonomicGroup'])} have no taxonomic group** in the "
          f"FirstRecords taxonomy table, and {_n(sp['inOtherGroup'])} fall in the model's \"other\" group (everything that is neither a "
          "vascular plant nor an insect), which shares one set of routes. "
          f"{_n(sp['noGbifMatch'])} species have no GBIF match, so the GBIF check cannot see them. "
          f"{_n(sp['inOneRegionOnly'])} species are recorded in one place only, so a forecast for them rests on that single source place.", "",
          "| Model group | Species |", "| --- | ---: |"]
    L += [f"| {g} | {_n(v)} |" for g, v in sp["byGroup"].items()]
    L += ["", "## 4. Routes that rest on few observed moves", "",
          f"A route is kept if it is among the 40 strongest into a place for a species group. Its strength counts the species "
          f"that were in the source place ten years before the learning end and were first recorded in the target place in the "
          f"ten years up to it (\"observed moves\"), smoothed toward the average. A route with fewer than {THIN_ROUTE} moves is "
          "mostly that average. "
          + r["routesToday"], "",
          f"| As of | Kept routes | With no observed move | Under {THIN_ROUTE} moves | Share under {THIN_ROUTE} | Places with no incoming route | "
          f"Places with no route that has a move | Places with no route of {THIN_ROUTE}+ moves |",
          "| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |"]
    for t in r["routes"]:
        L.append(f"| {t['asOf']} | {_n(t['routes'])} | {_n(t['withNoMoves'])} | {_n(t['under3Moves'])} | {100 * t['share']:.1f}% | "
                 f"{t['placesNoIncomingRoute']} | {t['placesNoRouteWithAMove']} | {t['placesNoRouteWith3Moves']} |")
    L += ["", "Counts are over kept routes in all three groups, so one pair of places can appear up to three times. No place has "
          "zero incoming routes because the smoothing gives every pair a small positive strength; the last two columns show how "
          "many places have no route backed by an observed move, or by three.", "",
          "## 5. What the cleaning step does, and how the sources are spread", "",
          f"The raw table has {_n(raw['rows'])} rows. {_n(raw['noSpeciesOrPlace'])} name no species or no place, {_n(raw['absent'])} "
          f"say the species is absent and {_n(raw['lowConfidence'])} are marked low confidence; those are dropped. "
          f"{_n(raw['rowsUsed'])} rows are used. Of those, {_n(raw['uncertainStatusKept'])} have the status \"uncertain\" and "
          f"{_n(raw['notMarkedHighConfidence'])} are not marked high confidence; both are kept, as the registered model does. "
          f"{raw['yearBefore1500']} rows date a first record before the year 1500, which is a historical estimate, not a "
          f"survey. The rows come from {raw['sources']} cited sources, and the five largest supply "
          f"{100 * raw['topFiveShare']:.1f}% of them, so the picture of which places and groups are covered follows what a few "
          "compilations chose to include:", "", "| Source (bibliographic citation) | Rows used |", "| --- | ---: |"]
    L += [f"| {s['source']} | {_n(s['rows'])} |" for s in raw["topSources"]]
    L += ["", "## What the data cannot support", "",
          "- **A rate of arrival.** Records are first detections, so a fall in records is partly a fall in recording and in "
          "publishing, not only in arrivals (section 2).",
          "- **Lists for places with few records.** The test scored the best-recorded places only (section 1).",
          "- **Species with no earlier record elsewhere.** A species needs a foreign record to have routes (section 3).",
          "- **Strong claims from single routes.** Many kept routes rest on few moves (section 4); the Routes page shows the "
          "counts behind each one.",
          "- **A claim about every group.** Plants and insects have their own routes; everything else shares one set (section 3).",
          "- **Anything about transport.** Nothing in FirstRecords records how a species travelled between two places, only "
          "where and when it was first recorded.", ""]
    return "\n".join(L)


def write(d: Data) -> dict:
    r = run(d)
    (C.RESULTS / "gaps.json").write_text(json.dumps(r, indent=1) + "\n", encoding="utf-8")
    (C.RESULTS / "GAPS.md").write_text(render(r), encoding="utf-8")
    pl = r["records"]["places"]["fewerThan"]
    print(f"gaps: {pl['10']} places under 10 records, {pl['50']} under 50; wrote results/GAPS.md and gaps.json")
    return r
