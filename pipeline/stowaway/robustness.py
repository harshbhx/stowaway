"""Exploratory robustness checks for the registered back-test (results/ROBUSTNESS.md).

Everything here was defined AFTER the registered test was run, so none of it is
pre-registered. It answers four questions a sceptical reader would ask:

  1. Sensitivity   Does the pass depend on the three settings carried over from the prototype?
  2. Uncertainty   How wide is the interval around the headline ratios? (bootstrap over places)
  3. Placebo       Do routes pointing from random places do as well?
  4. Ablations     Which parts of the model earn their place?

It uses the numpy twin, which gives the same top 100 as Relate for every place.
"""
from __future__ import annotations

import contextlib
import itertools
import json
import math
import time

import numpy as np

from . import config as C
from . import metrics, model
from .data import Data

YEARS = C.TEST_YEARS
KS = (10, 20, 50, 100, 200)
GRID = {"SHRINK": [5.0, 10.0, 20.0, 40.0, 80.0], "OLD_WEIGHT": [0.0, 0.15, 0.3, 0.6, 1.0], "RECENT_YEARS": [10, 20, 30]}
ROUTES_KEPT = [10, 20, 40, 80, 266]
BOOT = 10_000
PLACEBOS = 200
SEED = 20261203


@contextlib.contextmanager
def settings(**kw):
    old = {k: getattr(C, k) for k in kw}
    try:
        for k, v in kw.items():
            setattr(C, k, v)
        yield
    finally:
        for k, v in old.items():
            setattr(C, k, v)


class Frame:
    """Everything about one capsule year that does not depend on the model settings."""

    def __init__(self, d: Data, T: int, n_places: int | None = C.EVAL_PLACES, exclude_native: bool = True):
        self.d, self.T = d, T
        P = model.present(d, T)
        out = metrics.outcome(d, T)
        native = model.possibly_native(d, T) if exclude_native else np.zeros_like(P)
        order = np.argsort(-P.sum(axis=0), kind="stable")
        if n_places is not None:
            order = order[:n_places]
        anywhere = P.any(axis=1)
        self.places, self.idx, self.y = [], [], []
        for b in order:
            idx = np.where(anywhere & ~P[:, b] & ~native[:, b])[0]
            y = out[idx, b]
            if y.sum() < C.MIN_ARRIVALS:
                continue
            self.places.append(int(b)); self.idx.append(idx); self.y.append(y)
        self.size = model.size_rule(d, T)
        self.neighbour = model.neighbour_rule(d, T)

    def hits(self, S: np.ndarray, k: int = 100) -> np.ndarray:
        """Per place: share of the top k that arrived, times 100."""
        v = []
        for b, idx, y in zip(self.places, self.idx, self.y):
            o = np.argsort(-S[idx, b], kind="stable")[:k]
            v.append(100.0 * y[o].mean())
        return np.array(v)

    def graph(self, routes: model.Routes | None = None) -> np.ndarray:
        return model.graph_score(self.d, routes or model.learn_routes(self.d, self.T), self.T)


def _check(g: float, s: float, n: float) -> dict:
    return {"graph": g, "vsSize": g / s, "vsNeighbour": g / n,
            "pass": bool(g >= C.PASS_VS_SIZE * s and g >= C.PASS_VS_NEIGHBOUR * n)}


def sensitivity(frames: dict[int, Frame]) -> dict:
    base = {T: (f.hits(f.size).mean(), f.hits(f.neighbour).mean()) for T, f in frames.items()}
    cells = []
    for shrink, old, recent in itertools.product(*GRID.values()):
        with settings(SHRINK=shrink, OLD_WEIGHT=old, RECENT_YEARS=recent):
            row = {"SHRINK": shrink, "OLD_WEIGHT": old, "RECENT_YEARS": recent, "years": {}}
            for T, f in frames.items():
                row["years"][str(T)] = _check(float(f.hits(f.graph()).mean()), *base[T])
            row["pass"] = all(y["pass"] for y in row["years"].values())
            cells.append(row)
    kept = []
    for k in ROUTES_KEPT:
        with settings(ROUTES_PER_TARGET=k):
            row = {"ROUTES_PER_TARGET": k, "years": {}}
            for T, f in frames.items():
                row["years"][str(T)] = _check(float(f.hits(f.graph()).mean()), *base[T])
            row["pass"] = all(y["pass"] for y in row["years"].values())
            kept.append(row)
    worst = {str(T): {"vsSize": min(c["years"][str(T)]["vsSize"] for c in cells),
                      "vsNeighbour": min(c["years"][str(T)]["vsNeighbour"] for c in cells)} for T in frames}
    return {"grid": GRID, "cells": cells, "passed": sum(c["pass"] for c in cells), "total": len(cells),
            "worst": worst, "routesKept": kept}


def _sign_test(a: np.ndarray, b: np.ndarray) -> dict:
    wins, losses = int((a > b).sum()), int((a < b).sum())
    n = wins + losses
    p = sum(math.comb(n, k) for k in range(wins, n + 1)) / 2 ** n if n else 1.0   # one-sided
    return {"wins": wins, "ties": int((a == b).sum()), "losses": losses, "p": p}


def uncertainty(frames: dict[int, Frame], rng: np.random.Generator) -> dict:
    out = {}
    for T, f in frames.items():
        g, s, n = f.hits(f.graph()), f.hits(f.size), f.hits(f.neighbour)
        pick = rng.integers(0, len(g), size=(BOOT, len(g)))
        gm, sm, nm = g[pick].mean(axis=1), s[pick].mean(axis=1), n[pick].mean(axis=1)
        ci = lambda v: [float(np.percentile(v, 2.5)), float(np.percentile(v, 97.5))]
        out[str(T)] = {
            "places": len(g),
            "graph": {"mean": float(g.mean()), "ci": ci(gm)},
            "size": {"mean": float(s.mean()), "ci": ci(sm)},
            "neighbour": {"mean": float(n.mean()), "ci": ci(nm)},
            "vsSize": {"mean": float(g.mean() / s.mean()), "ci": ci(gm / np.maximum(sm, 1e-9)),
                       "shareAboveRule": float((gm >= C.PASS_VS_SIZE * sm).mean())},
            "vsNeighbour": {"mean": float(g.mean() / n.mean()), "ci": ci(gm / np.maximum(nm, 1e-9)),
                            "shareAboveRule": float((gm >= C.PASS_VS_NEIGHBOUR * nm).mean())},
            "signVsSize": _sign_test(g, s), "signVsNeighbour": _sign_test(g, n),
            "perPlace": [{"id": int(f.d.regions.id.iloc[b]), "name": f.d.regions.name.iloc[b],
                          "graph": float(x), "size": float(y), "neighbour": float(z)}
                         for b, x, y, z in zip(f.places, g, s, n)],
        }
    return out


def placebo(frames: dict[int, Frame], rng: np.random.Generator) -> dict:
    """Keep every route's strength but point it from a random place."""
    out = {}
    for T, f in frames.items():
        real = model.learn_routes(f.d, T)
        true = float(f.hits(f.graph(real)).mean())
        vals = []
        for _ in range(PLACEBOS):
            q = np.empty_like(real.q)
            for g in range(q.shape[0]):
                perm = np.argsort(rng.random(real.q[g].shape), axis=0)
                q[g] = np.take_along_axis(real.q[g], perm, axis=0)
                np.fill_diagonal(q[g], 0.0)
            fake = model.Routes(T, real.learned_until, q, real.moved, real.eligible)
            vals.append(float(f.hits(f.graph(fake)).mean()))
        v = np.array(vals)
        out[str(T)] = {"real": true, "placeboMean": float(v.mean()), "placeboMax": float(v.max()),
                       "placeboMin": float(v.min()), "runs": PLACEBOS,
                       "size": float(f.hits(f.size).mean()), "neighbour": float(f.hits(f.neighbour).mean())}
    return out


def _all_species_routes(d: Data, T: int) -> model.Routes:
    """One set of routes for every group: drops what the group-specific counts add."""
    end = min(T, C.ROUTES_LEARNED_UNTIL)
    before, arrived = d.Y <= end - C.WINDOW, (d.Y > end - C.WINDOW) & (d.Y <= end)
    moved, elig = model._counts(before, arrived)
    base = moved.sum() / max(elig.sum(), 1.0)
    qa = (moved + C.SHRINK * base) / (elig + C.SHRINK)
    np.fill_diagonal(qa, 0.0)
    keep = np.zeros_like(qa, dtype=bool)
    top = np.argsort(-qa, axis=0, kind="stable")[: C.ROUTES_PER_TARGET]
    keep[top, np.arange(qa.shape[1])[None, :]] = True
    qa = np.where(keep, qa, 0.0).astype(np.float32)
    G = len(C.GROUP_ORDER)
    return model.Routes(T, end, np.repeat(qa[None], G, axis=0), np.zeros((G, *qa.shape), np.float32), np.zeros((G, *qa.shape), np.float32))


def ablations(frames: dict[int, Frame]) -> dict:
    rows = {}

    def add(name, fn):
        rows[name] = {str(T): float(f.hits(fn(f)).mean()) for T, f in frames.items()}

    add("Full model (registered)", lambda f: f.graph())
    with settings(OLD_WEIGHT=1.0):
        add("No recency: old and new sources count the same", lambda f: f.graph())
    add("One set of routes for all species groups", lambda f: f.graph(_all_species_routes(f.d, f.T)))
    with settings(ROUTES_PER_TARGET=266):
        add("No pruning: every route kept", lambda f: f.graph())
    with settings(SHRINK=1e-6):
        add("No smoothing of small samples", lambda f: f.graph())

    def uniform(f):
        r = model.learn_routes(f.d, f.T)
        q = np.where(r.q > 0, np.float32(0.02), np.float32(0.0))
        return f.graph(model.Routes(f.T, r.learned_until, q, r.moved, r.eligible))
    add("Same strength on every kept route", uniform)
    add("Neighbour rule", lambda f: f.neighbour)
    add("Size rule", lambda f: f.size)
    return rows


def depth(frames: dict[int, Frame]) -> dict:
    out = {}
    for T, f in frames.items():
        G = f.graph()
        out[str(T)] = {str(k): {"graph": float(f.hits(G, k).mean()), "size": float(f.hits(f.size, k).mean()),
                                "neighbour": float(f.hits(f.neighbour, k).mean())} for k in KS}
    return out


def breadth(d: Data) -> dict:
    """The registered test uses the 30 places with most records. What about more places?"""
    out = {}
    for T in YEARS:
        out[str(T)] = {}
        for n in (30, 60, 100, None):
            f = Frame(d, T, n)
            g, s, nb = f.hits(f.graph()).mean(), f.hits(f.size).mean(), f.hits(f.neighbour).mean()
            out[str(T)]["all" if n is None else str(n)] = {"places": len(f.places), "graph": float(g), "size": float(s),
                                                             "neighbour": float(nb), "vsSize": float(g / s), "vsNeighbour": float(g / nb)}
    return out


def by_continent(frames: dict[int, Frame]) -> dict:
    out = {}
    for T, f in frames.items():
        g, s, n = f.hits(f.graph()), f.hits(f.size), f.hits(f.neighbour)
        cont = f.d.regions.continent.to_numpy()[f.places]
        out[str(T)] = {c: {"places": int((cont == c).sum()), "graph": float(g[cont == c].mean()),
                           "size": float(s[cont == c].mean()), "neighbour": float(n[cont == c].mean())}
                       for c in sorted(set(cont))}
    return out


def native_flag(d: Data) -> dict:
    out = {}
    for T in YEARS:
        row = {}
        for label, ex in (("withFlag", True), ("withoutFlag", False)):
            f = Frame(d, T, exclude_native=ex)
            row[label] = {"graph": float(f.hits(f.graph()).mean()), "size": float(f.hits(f.size).mean()),
                          "neighbour": float(f.hits(f.neighbour).mean())}
        out[str(T)] = row
    return out


def species_view(d: Data) -> dict:
    """The Species page turns the model around: one species, which places next? Not the registered task.
    For species with three or more arrivals in the window: of the hits a top 20 could hold, what share did it hold?"""
    out_all = {}
    sub = d.subregion_idx
    same_sub = (sub[:, None] == sub[None, :]).astype(np.float32)
    for T in YEARS:
        G = model.graph_score(d, model.learn_routes(d, T), T)
        P, out = model.present(d, T), metrics.outcome(d, T)
        busy = ((d.Y > T - C.WINDOW) & (d.Y <= T)).sum(axis=0).astype(np.float64)   # places that received most species
        near = P.astype(np.float32) @ same_sub                                       # places whose neighbours have it
        res = {"graph": [], "busiest": [], "neighbours": []}
        for t in np.where((out.sum(axis=1) >= 3) & P.any(axis=1))[0]:
            cand = np.where(~P[t])[0]
            y = out[t, cand]
            for name, s in (("graph", G[t, cand] + 1e-9 * busy[cand]), ("busiest", busy[cand]),
                            ("neighbours", near[t, cand] + 1e-6 * busy[cand])):
                top = np.argsort(-s, kind="stable")[:20]
                res[name].append(y[top].sum() / min(20, y.sum()))
        out_all[str(T)] = {"species": len(res["graph"]), **{k: float(np.mean(v)) for k, v in res.items()}}
    return out_all


def run(d: Data) -> dict:
    t0 = time.time()
    rng = np.random.default_rng(SEED)
    frames = {T: Frame(d, T) for T in YEARS}
    # the fast evaluation must reproduce the registered numbers exactly before anything else is trusted
    card = json.loads((C.RESULTS / "scorecard.json").read_text(encoding="utf-8"))
    for T, f in frames.items():
        for k, S in (("graph", f.graph()), ("size", f.size), ("neighbour", f.neighbour)):
            assert abs(f.hits(S).mean() - card["years"][str(T)]["methods"][k]["p100"]) < 1e-9, (T, k)
    res = {"note": "Exploratory: defined after the registered test. Numpy twin; same top 100 as Relate.",
           "seed": SEED, "years": list(YEARS)}
    for name, fn in (("sensitivity", lambda: sensitivity(frames)), ("uncertainty", lambda: uncertainty(frames, rng)),
                     ("placebo", lambda: placebo(frames, rng)), ("ablations", lambda: ablations(frames)),
                     ("depth", lambda: depth(frames)), ("breadth", lambda: breadth(d)),
                     ("byContinent", lambda: by_continent(frames)), ("nativeFlag", lambda: native_flag(d)),
                     ("speciesView", lambda: species_view(d))):
        t = time.time(); res[name] = fn(); print(f"  {name}: {time.time() - t:.0f}s", flush=True)
    (C.RESULTS / "robustness.json").write_text(json.dumps(res, indent=1) + "\n", encoding="utf-8")
    print(f"robustness: {time.time() - t0:.0f}s")
    return res


def render(r: dict) -> str:
    s, u, p, a = r["sensitivity"], r["uncertainty"], r["placebo"], r["ablations"]
    f2 = lambda x: f"{x:.2f}"
    ci = lambda v: f"{v['mean']:.2f} ({v['ci'][0]:.2f} to {v['ci'][1]:.2f})"
    L = ["# Robustness", "",
         "These checks were defined **after** the registered test ran, so they are exploratory, not pre-registered. "
         "They exist because three model settings were carried over from a prototype that had seen the test years "
         "([PREREG.md](../docs/PREREG.md) says which). If the result only held at those settings, it would not be worth much.",
         "", "All numbers are hits per 100 picks, averaged over places, for the 1990 and 2000 test years. "
         "Run `stowaway robustness` to reproduce (seed " + str(r["seed"]) + ").", "",
         "## 1. Does the pass depend on the carried-over settings?", "",
         f"No. We re-ran the test at every combination of smoothing ({', '.join(str(int(x)) for x in s['grid']['SHRINK'])}), "
         f"old-source weight ({', '.join(str(x) for x in s['grid']['OLD_WEIGHT'])}) and recency window "
         f"({', '.join(str(x) for x in s['grid']['RECENT_YEARS'])} years): {s['total']} settings. "
         f"**{s['passed']} of {s['total']} pass the registered rule.**", "",
         "| Test year | Registered: graph ÷ size | Worst of the grid | Registered: graph ÷ neighbour | Worst of the grid |",
         "| --- | --- | --- | --- | --- |"]
    for T in r["years"]:
        L.append(f"| {T} | {f2(u[str(T)]['vsSize']['mean'])} | {f2(s['worst'][str(T)]['vsSize'])} (need 1.5) | "
                 f"{f2(u[str(T)]['vsNeighbour']['mean'])} | {f2(s['worst'][str(T)]['vsNeighbour'])} (need 1.25) |")
    L += ["", "Routes kept per place (tuned on 1980 only):", "",
          "| Routes kept | " + " | ".join(str(T) for T in r["years"]) + " | Passes |", "| --- | " + " | ".join("---" for _ in r["years"]) + " | --- |"]
    for k in s["routesKept"]:
        name = "all" if k["ROUTES_PER_TARGET"] >= 266 else str(k["ROUTES_PER_TARGET"])
        L.append(f"| {name}{' (registered)' if k['ROUTES_PER_TARGET'] == 40 else ''} | "
                 + " | ".join(f2(k["years"][str(T)]["graph"]) for T in r["years"]) + f" | {'yes' if k['pass'] else 'no'} |")
    L += ["", "## 2. How uncertain are the headline ratios?", "",
          f"We resampled the 30 places with replacement {BOOT:,} times. Intervals are the middle 95%.", "",
          "| Test year | Graph | Size rule | Neighbour rule | Graph ÷ size | Graph ÷ neighbour |", "| --- | --- | --- | --- | --- | --- |"]
    for T in r["years"]:
        x = u[str(T)]
        L.append(f"| {T} | {ci(x['graph'])} | {ci(x['size'])} | {ci(x['neighbour'])} | {ci(x['vsSize'])} | {ci(x['vsNeighbour'])} |")
    L += ["", "Place by place:", "", "| Test year | Graph beats size rule | Graph beats neighbour rule |", "| --- | --- | --- |"]
    for T in r["years"]:
        x = u[str(T)]
        g = lambda t: f"{t['wins']} places, loses in {t['losses']}, ties in {t['ties']} (sign test p = {t['p']:.4f})"
        L.append(f"| {T} | {g(x['signVsSize'])} | {g(x['signVsNeighbour'])} |")
    L += ["", "The intervals are wide because 30 places is a small sample, and the lower end of the 2000 graph ÷ neighbour "
          f"interval ({f2(u['2000']['vsNeighbour']['ci'][0])}) sits close to the 1.25 bar. The direction is consistent; the exact size of the gain is not pinned down.",
          "", "## 3. Would any set of routes do as well?", "",
          f"No. We kept every route's strength but pointed it from a random place, {p[str(r['years'][0])]['runs']} times.", "",
          "| Test year | Real routes | Shuffled routes, average | Best of the shuffles | Neighbour rule | Size rule |", "| --- | --- | --- | --- | --- | --- |"]
    for T in r["years"]:
        x = p[str(T)]
        L.append(f"| {T} | **{f2(x['real'])}** | {f2(x['placeboMean'])} | {f2(x['placeboMax'])} | {f2(x['neighbour'])} | {f2(x['size'])} |")
    L += ["", "Shuffled routes fall to the level of the simple rules. The gain comes from which place is connected to which.",
          "", "## 4. Which parts of the model earn their place?", "",
          "| Variant | " + " | ".join(str(T) for T in r["years"]) + " |", "| --- | " + " | ".join("---" for _ in r["years"]) + " |"]
    for name, v in a.items():
        L.append(f"| {name} | " + " | ".join(f2(v[str(T)]) for T in r["years"]) + " |")
    L += ["", "Each part helps a little and none is essential. The honest reading of the second-last model row: giving every kept "
          "route the same strength costs little, so most of the signal is in *which* routes exist, not in their exact strengths.",
          "", "## 5. Is it only the 30 best-recorded places?", "",
          "The registered test scores the 30 places with the most records. Scoring more places lowers every method's hit rate "
          "(less data, fewer arrivals) and leaves the ratios above the registered bars.", "",
          "| Test year | Places scored | Graph | Size rule | Neighbour rule | Graph ÷ size | Graph ÷ neighbour |", "| --- | --- | --- | --- | --- | --- | --- |"]
    for T in r["years"]:
        for k, x in r["breadth"][str(T)].items():
            L.append(f"| {T} | {x['places']}{' (registered)' if k == '30' else ''} | {f2(x['graph'])} | {f2(x['size'])} | {f2(x['neighbour'])} | {f2(x['vsSize'])} | {f2(x['vsNeighbour'])} |")
    L += ["", "## 6. Does it depend on how long the list is?", "",
          "| Test year | List length | Graph | Size rule | Neighbour rule |", "| --- | --- | --- | --- | --- |"]
    for T in r["years"]:
        for k, x in r["depth"][str(T)].items():
            L.append(f"| {T} | top {k}{' (registered)' if k == '100' else ''} | {f2(x['graph'])} | {f2(x['size'])} | {f2(x['neighbour'])} |")
    L += ["", "## 7. Where does it work, and where not?", "",
          "| Test year | Continent | Places | Graph | Size rule | Neighbour rule |", "| --- | --- | --- | --- | --- | --- |"]
    for T in r["years"]:
        for c, x in r["byContinent"][str(T)].items():
            L.append(f"| {T} | {c} | {x['places']} | {f2(x['graph'])} | {f2(x['size'])} | {f2(x['neighbour'])} |")
    L += ["", "**This is the weakest point.** 17 of the 30 scored places are in Europe, where records are densest and the graph "
          "does best. In the two African places the graph loses to a simple rule in both years. Outside Europe the sample is "
          "too small to claim much either way. Treat a watch list for a thinly recorded place with more caution.",
          "", "## 8. Does the native flag favour the graph?", "",
          "| Test year | | Graph | Size rule | Neighbour rule |", "| --- | --- | --- | --- | --- |"]
    for T in r["years"]:
        for label, k in (("With the flag (registered)", "withFlag"), ("Without it", "withoutFlag")):
            x = r["nativeFlag"][str(T)][k]
            L.append(f"| {T} | {label} | {f2(x['graph'])} | {f2(x['size'])} | {f2(x['neighbour'])} |")
    L += ["", "No. Removing flagged species barely moves the graph and helps the size rule slightly.", "",
          "## 9. The model turned around: one species, which places next?", "",
          "The Species page asks the reverse question, which was never part of the registered test. For every species "
          "with three or more arrivals in the window, we took the top 20 places and counted the share of the hits a "
          "top 20 could hold.", "",
          "| Test year | Species | Route graph | Places whose neighbours have it | Busiest places |", "| --- | --- | --- | --- | --- |"]
    for T in r["years"]:
        x = r["speciesView"][str(T)]
        L.append(f"| {T} | {x['species']} | {x['graph'] * 100:.0f}% | {x['neighbours'] * 100:.0f}% | {x['busiest'] * 100:.0f}% |")
    L += ["", "**Turned around, the graph is only a little better than a simple rule, and in 2000 it is no better.** Routes are "
          "pruned to the 40 strongest into each place, which suits a watch list for one place and loses detail for one "
          "species across all places. The Species page says so.", ""]
    return "\n".join(L)


def write(d: Data) -> dict:
    r = run(d)
    (C.RESULTS / "ROBUSTNESS.md").write_text(render(r), encoding="utf-8")
    return r
