"""A traced spot check of the registered back-test's hits (results/SPOT-CHECK.md, results/spot-check.json).

Exploratory and post-hoc: it reads the registered test, it does not change it. It draws a fixed-seed random sample of
30 of the back-test's graph hits (the place-and-species pairs in results/impact.json, which `stowaway impact` checks
against the registered scorecard), confirms each is a hit under the registered grading by re-running the Cypher on the
sealed stores, and traces each to its row in the FirstRecords table, with the source fields that row carries, so a
reader can check the year against the cited source.
"""
from __future__ import annotations

import json
import random

import pandas as pd

from . import config as C

SEED = 20261209
N = 30
WINDOW = C.WINDOW


def all_hits(impact: dict) -> list[dict]:
    """Every graph hit of the registered test, in a fixed order (list year, place id, rank)."""
    out = []
    for T, y in impact["years"].items():
        for p in y["perPlace"]:
            for h in p["hits"]:
                out.append({"listYear": int(T), "placeId": int(p["id"]), "place": p["name"], "speciesId": int(h["id"]),
                            "scientific": h["scientific"], "common": h.get("common", ""), "rank": int(h["rank"]),
                            "firstRecorded": int(h["firstRecorded"])})
    return sorted(out, key=lambda h: (h["listYear"], h["placeId"], h["rank"]))


def sample(hits: list[dict], n: int = N, seed: int = SEED) -> list[dict]:
    """n hits drawn without replacement with a seeded generator, shown in list year, place, rank order."""
    picked = random.Random(seed).sample(range(len(hits)), min(n, len(hits)))
    return [hits[i] for i in sorted(picked)]


def check_graded(hit: dict, capsule, full) -> list[str]:
    """Why a hit is not a hit under the registered grading; empty when it is one.

    Registered grading (docs/PREREG.md): the species is among the place's top 100 on the list built from the sealed capsule
    for the list year, and was first recorded there in the following ten years.
    """
    from .evaluate import cypher_topk
    problems = []
    ids = cypher_topk(capsule, hit["placeId"], hit["listYear"], 100)
    if hit["speciesId"] not in ids:
        problems.append("not in the place's top 100 on the sealed list")
    elif ids.index(hit["speciesId"]) + 1 != hit["rank"]:
        problems.append(f"rank is {ids.index(hit['speciesId']) + 1}, not {hit['rank']}")
    q = (C.QUERIES / "reveal.cypher").read_text(encoding="utf-8")
    got = {int(r["id"]): int(r["arrived"]) for r in
           full.execute(q, {"place": hit["placeId"], "asOf": hit["listYear"], "ids": [hit["speciesId"]]}).fetchall()}
    if hit["speciesId"] not in got:
        problems.append("not first recorded there in the ten years after the list year")
    else:
        y = got[hit["speciesId"]]
        if y != hit["firstRecorded"]:
            problems.append(f"first recorded {y}, not {hit['firstRecorded']}")
        if not hit["listYear"] < y <= hit["listYear"] + WINDOW:
            problems.append("first-record year is outside the ten years after the list year")
    return problems


def clean(raw: pd.DataFrame) -> pd.DataFrame:
    """The raw rows the model keeps, with the numeric year (the same filters as data.load())."""
    r = raw[(raw.taxonID != "") & (raw.locationID != "")]
    r = r[~r.occurrenceStatus.isin(C.DROP_STATUS) & ~r.confidenceFirstRecordEvent.isin(C.DROP_CONFIDENCE)]
    return r.assign(year=pd.to_numeric(r.firstRecordEvent, errors="coerce")).dropna(subset=["year"])


FIELDS = ["verbatimLocation", "verbatimFirstRecordEvent", "confidenceFirstRecordEvent", "occurrenceStatus",
          "establishmentMeans", "datasetName", "bibliographicCitation"]


def trace(hit: dict, rows: pd.DataFrame) -> dict:
    """The FirstRecords rows behind a hit: the row or rows dated with the earliest year for that species and place."""
    own = rows[(rows.taxonID == str(hit["speciesId"])) & (rows.locationID == str(hit["placeId"]))]
    if own.empty:
        return {"found": False, "rows": 0, "year": None, "sources": []}
    first = own[own.year == own.year.min()]
    return {"found": True, "rows": int(len(own)), "year": int(own.year.min()), "sameYearRows": int(len(first)),
            "sources": [{k: str(r[k]) for k in FIELDS} for _, r in first.drop_duplicates(FIELDS).iterrows()]}


def run(d, impact: dict | None = None, raw: pd.DataFrame | None = None) -> dict:
    import relate
    from .gaps import read_raw
    impact = json.loads((C.RESULTS / "impact.json").read_text(encoding="utf-8")) if impact is None else impact
    rows = clean(read_raw() if raw is None else raw)
    hits = all_hits(impact)
    picked = sample(hits)
    full = relate.connect(str(C.DATA / "stowaway.rl"), read_only=True)
    caps = {T: relate.connect(str(C.DATA / "capsules" / f"{T}.rl"), read_only=True) for T in C.TEST_YEARS}
    out = []
    for h in picked:
        t = trace(h, rows)
        problems = check_graded(h, caps[h["listYear"]], full)
        if t["found"] and t["year"] != h["firstRecorded"]:
            problems.append(f"FirstRecords row says {t['year']}")
        if not t["found"]:
            problems.append("no FirstRecords row")
        out.append({**h, "trace": t, "problems": problems})
    for c in caps.values():
        c.close()
    full.close()
    return {"note": "Exploratory and post-hoc: samples the registered test's hits, changes nothing in it.",
            "seed": SEED, "sampleSize": len(out), "hitsInTest": len(hits), "sample": out,
            "allChecksPassed": all(not s["problems"] for s in out)}


def _cell(s: str) -> str:
    return (s or "").replace("|", "/").replace("\n", " ").strip() or "none"


def render(r: dict) -> str:
    L = ["# Spot check: 30 of the back-test's hits, traced to their source rows", "",
         "**Exploratory and post-hoc.** This samples the registered test's own hits; it changes nothing in the test.", "",
         "## Method", "",
         f"The registered back-test ([`docs/PREREG.md`](../docs/PREREG.md)) has {r['hitsInTest']:,} graph hits: a species on a place's "
         "top-100 list, built from the graph as it stood at the end of 1990 or 2000, that was first recorded in that place in the "
         f"next ten years ([`IMPACT.md`](IMPACT.md) counts them). This page takes {r['sampleSize']} of them at random, with Python's "
         f"`random.Random({r['seed']})` over the hits sorted by list year, place id and rank, so the same command draws the same sample. "
         "Run `stowaway spotcheck` to reproduce it.", "",
         "For each hit the table gives the rank the species had on the list, the year the graph says it was first recorded, and "
         "the FirstRecords row or rows behind that year: where the table says the record was made, the year as the source wrote it, "
         "how confident FirstRecords is, and the source it cites. FirstRecords keeps one row per source, so when several rows give the "
         "same earliest year, all their sources are listed. A table row can be checked against the cited paper or database "
         "without running anything.", "",
         "## The sample", "",
         "| # | Species | Place | List | Rank | First recorded | Place as the source wrote it | Year as written | Confidence | Source |",
         "| ---: | --- | --- | ---: | ---: | ---: | --- | --- | --- | --- |"]
    for i, s in enumerate(r["sample"], 1):
        src = s["trace"]["sources"]
        name = f"*{s['scientific']}*" + (f" ({s['common']})" if s["common"] else "")
        L.append(f"| {i} | {_cell(name)} | {_cell(s['place'])} | {s['listYear']} | {s['rank']} | {s['firstRecorded']} | "
                 f"{_cell('; '.join(x['verbatimLocation'] for x in src))} | "
                 f"{_cell('; '.join(x['verbatimFirstRecordEvent'] for x in src))} | "
                 f"{_cell('; '.join(x['confidenceFirstRecordEvent'] for x in src))} | "
                 f"{_cell('; '.join(x['bibliographicCitation'] + (' via ' + x['datasetName'] if x['datasetName'] else '') for x in src))} |")
    ok = sum(1 for s in r["sample"] if not s["problems"])
    multi = sum(1 for s in r["sample"] if s["trace"].get("sameYearRows", 0) > 1)
    L += ["", "## What was checked automatically", "",
          f"{ok} of {r['sampleSize']} sampled hits passed every automatic check:", "",
          "- The species is in the place's top 100 on the list that `queries/watchlist.cypher` returns from the sealed capsule for the list year, at the rank shown.",
          "- `queries/reveal.cypher` on the full store gives the same first-record year, and it falls after the list year and no later than ten years after it, the registered grading.",
          "- The FirstRecords table has a row for that species and place, and the earliest year among the rows the model keeps (not marked absent, not low confidence, with a numeric year) is the year shown.",
          f"- Where several source rows share the earliest year, all are listed ({multi} of {r['sampleSize']} hits here).", ""]
    for i, s in enumerate(r["sample"], 1):
        if s["problems"]:
            L.append(f"Problem with sample {i} ({s['scientific']}, {s['place']}): " + "; ".join(s["problems"]))
    L += ["## What a person still needs to check", "",
          "- **That the cited source says what FirstRecords says.** The year and place in the table are FirstRecords' transcription. "
          "Nothing here opens the paper, report or database named in the Source column.",
          "- **That a first record is the first arrival.** It is the earliest year a source reports, and the species may have been "
          "there before; a hit means the species was first recorded there in the window, not that it arrived then.",
          "- **That the place is the one meant.** FirstRecords place names can cover an island, a country or a region; the "
          "\"place as the source wrote it\" column shows where the source says the record was made, and it may be narrower than the "
          "place the graph uses.",
          "- **That the sample is representative.** Thirty hits out of "
          f"{r['hitsInTest']:,} show that the pipeline traces cleanly. They say nothing about the misses, and thirty is too few to "
          "estimate an error rate.",
          "- **The 30 places and 2 years are the registered ones**, 17 of the 30 places in Europe, so the sample is mostly European too.", ""]
    return "\n".join(L)


def write(d) -> dict:
    r = run(d)
    (C.RESULTS / "spot-check.json").write_text(json.dumps(r, indent=1) + "\n", encoding="utf-8")
    (C.RESULTS / "SPOT-CHECK.md").write_text(render(r), encoding="utf-8")
    bad = [s for s in r["sample"] if s["problems"]]
    print(f"spotcheck: {r['sampleSize']} of {r['hitsInTest']:,} hits sampled, {len(bad)} with a problem")
    return r
