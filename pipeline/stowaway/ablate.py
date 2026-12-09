"""Ablation: which ingredient of the route model earns the registered result? (results/ABLATION.md)

Exploratory and post-hoc: defined after the registered test ran, so it is not pre-registered and changes nothing
in it. Each row re-runs the registered back-test (the same 30 places, years 1990 and 2000, top 100, hits per 100
picks, graded on the next ten years) with one ingredient of the route model taken out. It reuses the existing code
paths: robustness.Frame for the places and the grading, model.learn_routes and model.graph_score for the model.
The numpy twin is used, which gives the same top 100 as Relate for every place.
"""
from __future__ import annotations

import json
import time

import numpy as np

from . import config as C
from . import model
from .data import Data
from .robustness import Frame, _all_species_routes, settings

YEARS = C.TEST_YEARS
FULL = "Full model (registered)"
SHUFFLED = "Route sources shuffled"
CHUNK = 256


def single_route_score(f: Frame, routes: model.Routes) -> np.ndarray:
    """Score a species in a place by its single strongest route only, instead of combining every route.

    The registered score is 1 - prod over sources a of (1 - q) ** w; here the product over sources becomes the
    one source with the largest term. Only the scored places' columns are filled, which is all grading reads.
    """
    d, T = f.d, f.T
    W = model.weights(d, T)
    g_idx = d.group_idx
    S = np.zeros(d.Y.shape, dtype=np.float32)
    cols = np.array(f.places)
    for g in range(len(C.GROUP_ORDER)):
        rows = np.where(g_idx == g)[0]
        lq = np.log1p(-np.clip(np.round(routes.q[g][:, cols], 6), 0.0, C.Q_CAP)).astype(np.float32)   # (a, scored b)
        for i in range(0, len(rows), CHUNK):
            r = rows[i:i + CHUNK]
            S[np.ix_(r, cols)] = 1.0 - np.exp((W[r][:, :, None] * lq[None]).min(axis=1))
    return S + C.TIEBREAK * model.present(d, T).sum(axis=1, keepdims=True).astype(np.float32)


def variants() -> list[tuple[str, str, object]]:
    """(key, what was removed, function of a Frame that returns the score matrix)."""
    def no_routes(f):
        r = model.learn_routes(f.d, f.T)
        return f.graph(model.Routes(f.T, r.learned_until, np.zeros_like(r.q), r.moved, r.eligible))

    def with_settings(**kw):
        def fn(f):
            with settings(**kw):
                return f.graph()
        return fn

    def uniform(f):
        r = model.learn_routes(f.d, f.T)
        q = np.where(r.q > 0, np.float32(0.02), np.float32(0.0))
        return f.graph(model.Routes(f.T, r.learned_until, q, r.moved, r.eligible))

    def older_decade(f):
        return f.graph(model.learn_routes(f.d, f.T - C.WINDOW))

    return [
        ("full", "Nothing (the registered model)", lambda f: f.graph()),
        ("no_routes", "All routes: every route set to zero, so only the size fallback is left (the size rule)", no_routes),
        ("shuffled", "Which place a route comes from: each route's strength kept but pointed from a random place "
                     "(the stored robustness result, average of 200 shuffles)", None),
        ("strongest_only", "Combining routes: each species and place scored by its single strongest route, "
                           "not by all routes together", lambda f: single_route_score(f, model.learn_routes(f.d, f.T))),
        ("one_group", "The species group: one set of routes for plants, insects and the rest", lambda f: f.graph(_all_species_routes(f.d, f.T))),
        ("no_recency", "Weighting by how long a species has been in the source place (old and new sources count the same)",
         with_settings(OLD_WEIGHT=1.0)),
        ("no_smoothing", "Smoothing by record counts: small samples are not pulled towards the average", with_settings(SHRINK=1e-6)),
        ("no_strengths", "Route strengths: every kept route gets the same strength", uniform),
        ("no_pruning", "Pruning: all routes kept, not the 40 strongest into each place", with_settings(ROUTES_PER_TARGET=266)),
        ("older_decade", "Recent learning: routes learned from the decade before the registered one", older_decade),
    ]


def run(d: Data) -> dict:
    t0 = time.time()
    frames = {T: Frame(d, T) for T in YEARS}
    card = json.loads((C.RESULTS / "scorecard.json").read_text(encoding="utf-8"))
    rob_path = C.RESULTS / "robustness.json"
    rob = json.loads(rob_path.read_text(encoding="utf-8")) if rob_path.exists() else None
    rows, size_rule = [], {str(T): float(f.hits(f.size).mean()) for T, f in frames.items()}
    for key, what, fn in variants():
        t = time.time()
        if fn is None:   # reuse the stored placebo run: re-running 200 shuffles adds nothing
            if rob is None:
                continue
            hits = {str(T): float(rob["placebo"][str(T)]["placeboMean"]) for T in YEARS}
            source = "stored in results/robustness.json"
        else:
            hits = {str(T): float(f.hits(fn(f)).mean()) for T, f in frames.items()}
            source = "re-run now"
        rows.append({"key": key, "removed": what, "hits": hits, "source": source, "seconds": round(time.time() - t, 1)})
        print(f"  {key}: " + ", ".join(f"{k} {v:.2f}" for k, v in hits.items()), flush=True)
    full = rows[0]["hits"]
    for r in rows:
        r["change"] = {k: r["hits"][k] - full[k] for k in full}
        r["changePct"] = {k: 100 * r["change"][k] / full[k] for k in full}
    for T in YEARS:   # the re-run must reproduce the registered numbers before anything else is trusted
        assert abs(full[str(T)] - card["years"][str(T)]["relate"]["p100"]) < 1e-9, T
        assert abs(rows[1]["hits"][str(T)] - size_rule[str(T)]) < 1e-9, T   # no routes is the size rule
    res = {"note": "Exploratory and post-hoc: defined after the registered test. Numpy twin; same top 100 as Relate.",
           "years": list(YEARS), "places": {str(T): len(f.places) for T, f in frames.items()},
           "size": size_rule, "neighbour": {str(T): float(f.hits(f.neighbour).mean()) for T, f in frames.items()},
           "rows": rows, "seconds": round(time.time() - t0, 1)}
    print(f"ablate: {res['seconds']:.0f}s")
    return res


def render(r: dict) -> str:
    f2 = lambda x: f"{x:.2f}"
    sg = lambda x: f"{x:+.2f}"
    ys = [str(T) for T in r["years"]]
    L = ["# Ablation: which part of the model earns the result?", "",
         "**Exploratory and post-hoc.** This was defined after the registered test ran. It is not part of the "
         "pre-registration and changes nothing in it: the registered test, its settings, [`docs/PREREG.md`](../docs/PREREG.md) "
         "and every hashed file in `results/` are untouched.", "",
         "## Method", "",
         "The registered back-test, unchanged: the graph as known at the end of 1990 and of 2000, the 30 places with the "
         "most records up to that year, each place's top 100, graded on the first records in the next ten years, hits per "
         "100 picks averaged over places. In each row below one ingredient of the route model is removed and everything else "
         "is left as registered. The code reuses the registered model (`model.learn_routes`, `model.graph_score`) and the "
         "grading of [`robustness.py`](../pipeline/stowaway/robustness.py); only the removal is new. It uses the numpy "
         "twin, which gives the same top 100 as Relate. The first row reproduces the registered Relate numbers exactly, "
         "and the no-routes row reproduces the size rule exactly; the run stops if either does not.", "",
         f"Run `stowaway ablate` to reproduce. It took {r['seconds']:.0f} seconds on a laptop, plus about 3 seconds to load the data "
         "(the numpy twin is fast; no download is needed once the data is in `data/raw/`).", "",
         "## Result (hits per 100 picks)", "",
         "| What was removed | " + " | ".join(ys) + " | Change vs full, " + " | Change vs full, ".join(ys) + " |",
         "| --- | " + " | ".join("---:" for _ in ys) + " | " + " | ".join("---:" for _ in ys) + " |"]
    for x in r["rows"]:
        full = x["key"] == "full"
        L.append(f"| {x['removed']} | " + " | ".join(f2(x["hits"][y]) for y in ys) + " | "
                 + " | ".join("n/a" if full else f"{sg(x['change'][y])} ({x['changePct'][y]:+.0f}%)" for y in ys) + " |")
    L.append("| For scale: neighbour rule | " + " | ".join(f2(r["neighbour"][y]) for y in ys) + " | | |")
    L += ["", "## Plain reading", ""]
    by = {x["key"]: x for x in r["rows"]}
    L += [f"- **The routes are the result.** With no routes the model is the size rule, {f2(by['no_routes']['hits'][ys[0]])} and "
          f"{f2(by['no_routes']['hits'][ys[1]])}, against {f2(by['full']['hits'][ys[0]])} and {f2(by['full']['hits'][ys[1]])} for the full model."]
    if "shuffled" in by:
        L.append(f"- **Which place a route comes from matters.** Keep every strength but point it from a random place and the score falls to "
                 f"{f2(by['shuffled']['hits'][ys[0]])} and {f2(by['shuffled']['hits'][ys[1]])}, the level of the simple rules. "
                 "The graph's connections, not the number of routes or their strengths, carry the gain.")
    L += [f"- **Several routes together beat one.** Scoring by the single strongest route gives {f2(by['strongest_only']['hits'][ys[0]])} and "
          f"{f2(by['strongest_only']['hits'][ys[1]])}. Combining evidence from many source places is what the graph adds over a single link. "
          "(The model has one hop: a route is a direct link from one place to another. There is no multi-hop version to compare with, "
          "so this is the nearest ablation.)",
          "- **The smaller parts each help a little.** Species group, recency, smoothing by record counts and route strengths each cost "
          "between about 0.2 and 1.2 hits per 100 when removed, in one year or both; none is essential, and removing pruning changes little.",
          "- **Fresh learning helps in 1990, not clearly in 2000.** Routes learned from the decade before the registered one do worse in 1990 "
          "and the same in 2000, so the evidence for learning from the latest decade is mixed. The registered model already uses only the "
          "latest decade, so there is no 'latest decade only' row: this row tests the other direction.", "",
          "## Caveats", "",
          "- Post-hoc: these ablations were chosen after seeing the registered result, and the small differences (a few tenths) are within "
          "the noise of 30 places. Read the order of the large effects, not the second decimal.",
          "- Ablations are one at a time. Removing two ingredients together was not run.",
          "- Same 30 places per year as the registered test, 17 of them in Europe; see [ROBUSTNESS.md](ROBUSTNESS.md) for where the graph is weak.",
          "- The shuffled row is read from `results/robustness.json` (the average of 200 shuffles), not re-run, so it is only as fresh as that file.",
          "- Several of these variants also appear in the 'what each part adds' table of ROBUSTNESS.md; the numbers agree, and this table adds "
          "the no-routes, strongest-route and older-decade rows.", ""]
    return "\n".join(L)


def write(d: Data) -> dict:
    r = run(d)
    (C.RESULTS / "ablation.json").write_text(json.dumps(r, indent=1) + "\n", encoding="utf-8")
    (C.RESULTS / "ABLATION.md").write_text(render(r), encoding="utf-8")
    return r
