"""Impact count: what the 1990 and 2000 watch lists would have caught (results/IMPACT.md).

Exploratory and post-hoc: it reads the registered test, it does not change it. For the two sealed capsules and the
30 places the back-test scores, it takes each place's top 100 from queries/watchlist.cypher (the same call as
`stowaway verify`) and counts the species on that list that were first recorded in that place in the next ten
years (queries/reveal.cypher on the full store): the test's hits. The total must equal hits per 100 x picks in
results/RESULTS.md, and the run stops if it does not.
"""
from __future__ import annotations

import json

import relate

from . import config as C
from . import gbif
from .data import Data
from .evaluate import cypher_topk

EXAMPLE_PLACES = 2   # per test year, the places with the most hits
EXAMPLES = 4         # named species per example place


def run(d: Data) -> dict:
    card = json.loads((C.RESULTS / "scorecard.json").read_text(encoding="utf-8"))
    names = gbif.load_names(d)
    sci = dict(zip(d.taxa.id.astype(int), d.taxa.name))
    reveal = (C.QUERIES / "reveal.cypher").read_text(encoding="utf-8")
    full = relate.connect(str(C.DATA / "stowaway.rl"), read_only=True)
    years, all_species, total = {}, set(), 0
    for T in C.TEST_YEARS:
        y = card["years"][str(T)]
        cap = relate.connect(str(C.DATA / "capsules" / f"{T}.rl"), read_only=True)
        places, species, picks = [], set(), 0
        for p in y["places"]:
            ids = cypher_topk(cap, int(p["id"]), T, 100)
            rank = {i: n + 1 for n, i in enumerate(ids)}
            got = full.execute(reveal, {"place": int(p["id"]), "asOf": T, "ids": ids}).fetchall() if ids else []
            hits = sorted(({"id": int(r["id"]), "scientific": sci[int(r["id"])], "common": names.get(int(r["id"]), ""),
                            "listYear": T, "firstRecorded": int(r["arrived"]), "rank": rank[int(r["id"])]} for r in got),
                          key=lambda h: h["rank"])
            picks += len(ids)
            species |= {h["id"] for h in hits}
            places.append({"id": int(p["id"]), "name": p["name"], "picks": len(ids), "hits": hits})
        cap.close()
        pairs = sum(len(p["hits"]) for p in places)
        years[str(T)] = {"places": len(places), "picks": picks, "pairs": pairs, "distinctSpecies": len(species),
                         "hitsPer100": 100 * sum(len(p["hits"]) / p["picks"] for p in places) / len(places),
                         "publishedHitsPer100": y["relate"]["p100"], "perPlace": places}
        assert abs(years[str(T)]["hitsPer100"] - y["relate"]["p100"]) < 0.005, T
        assert pairs == round(y["relate"]["p100"] / 100 * picks), (T, pairs)   # hits per 100 x picks, rounded
        all_species |= species
        total += pairs
    full.close()
    return {"note": "Exploratory and post-hoc: counts the registered test's hits, changes nothing in it.",
            "years": years, "pairs": total, "distinctSpecies": len(all_species), "examples": examples(years)}


def examples(years: dict) -> list[dict]:
    """The places with the most hits in each year, and their best-ranked hits that have a common name."""
    out = []
    for T, y in years.items():
        best = sorted(y["perPlace"], key=lambda p: (-len(p["hits"]), p["name"]))[:EXAMPLE_PLACES]
        for p in best:
            named = [h for h in p["hits"] if h["common"]]
            out.append({"year": int(T), "place": p["name"], "hits": len(p["hits"]), "picks": p["picks"],
                        "species": named[:EXAMPLES]})
    return out


def render(r: dict) -> str:
    ys = list(r["years"])
    L = ["# Impact: what the watch lists would have caught", "",
         "**Exploratory and post-hoc.** This counts the registered test's own hits; it changes nothing in the test.", "",
         "## Method", "",
         "For each of the 30 places the registered test scores, we take the top 100 species on the watch list built from the "
         "graph as it stood at the end of 1990 or of 2000 (a sealed capsule, so nothing after that year is known), and count "
         "the species on it that were first recorded in that place in the following ten years. Those are the test's hits. "
         "A place-and-species pair is one species caught for one place; a species caught for several places counts once "
         "in the distinct total. Run `stowaway impact` to reproduce.", "",
         "## The count", "",
         "| Capsule | Places | Picks | Hits (place-and-species pairs) | Distinct species | Hits per 100 picks | In RESULTS.md |",
         "| --- | ---: | ---: | ---: | ---: | ---: | ---: |"]
    for T in ys:
        y = r["years"][T]
        L.append(f"| {T} | {y['places']} | {y['picks']:,} | {y['pairs']:,} | {y['distinctSpecies']:,} | {y['hitsPer100']:.2f} | {y['publishedHitsPer100']:.2f} |")
    L += ["", f"Across both lists: **{r['pairs']:,} place-and-species pairs**, **{r['distinctSpecies']:,} distinct species**. "
          "The hits per 100 picks match results/RESULTS.md, and pairs equal that figure times the picks, rounded to a whole species "
          "(the published figure has two decimals).", "",
          "In plain words: had these lists been drawn up at the time, "
          f"{r['years'][ys[0]]['pairs']:,} (1990) and {r['years'][ys[1]]['pairs']:,} (2000) first arrivals were on them, "
          f"out of {r['years'][ys[0]]['picks']:,} and {r['years'][ys[1]]['picks']:,} picks. Most picks still miss.", "",
          "## Examples", "",
          "Per test year, the two places with the most hits, and up to four of their best-ranked hits that GBIF gives an English "
          "name for. Rank is the species' position on that place's list of 100.", ""]
    for e in r["examples"]:
        L += [f"### {e['place']}, list from {e['year']}: {e['hits']} of {e['picks']} picks arrived", "",
              "| Species | Scientific name | Rank on the list | List year | First recorded there |", "| --- | --- | ---: | ---: | ---: |"]
        L += [f"| {s['common']} | *{s['scientific']}* | {s['rank']} | {s['listYear']} | {s['firstRecorded']} |" for s in e["species"]]
        L.append("")
    L += ["## Caveats", "",
          "- A hit is a first record, not an invasion: it says the species was recorded there for the first time, as the registered test defines it.",
          "- The lists were not acted on; this says what they would have pointed at, not what would have been prevented.",
          "- The same 30 places as the test, 17 of them in Europe, where records are densest.",
          "- Names are GBIF's English names where it has one; the examples were chosen by hits and rank, not for being striking.", ""]
    return "\n".join(L)


def write(d: Data) -> dict:
    r = run(d)
    (C.RESULTS / "impact.json").write_text(json.dumps(r, indent=1) + "\n", encoding="utf-8")
    (C.RESULTS / "IMPACT.md").write_text(render(r), encoding="utf-8")
    print(f"impact: {r['pairs']:,} pairs, {r['distinctSpecies']:,} distinct species")
    return r
