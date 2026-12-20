"""The pre-registered back-test (docs/PREREG.md).

For every capsule year it scores the graph twice: in numpy (fast, every candidate,
gives AUC) and as queries/watchlist.cypher running in Relate on the sealed capsule
store (the product). The headline numbers are the Relate ones; the numpy twin must
agree with them (tests/test_parity.py).
"""
from __future__ import annotations

import hashlib
import json
import time

import numpy as np
import relate

from . import config as C
from . import metrics, model
from .data import Data


def cypher_topk(conn, place_id: int, T: int, k: int) -> list[int]:
    q = (C.QUERIES / "watchlist.cypher").read_text(encoding="utf-8")
    rows = conn.execute(q, {"place": place_id, "asOf": T, "limit": k + 60, "group": None, "fine": None}).fetchall()
    return [int(r["id"]) for r in rows if not r["possiblyNative"]][:k]


def relate_eval(d: Data, T: int, places: list[int]) -> dict:
    """Hits in the top 20 and 100 of the Cypher watch list, run in Relate on the sealed capsule."""
    path = C.DATA / "capsules" / f"{T}.rl"
    conn = relate.connect(str(path), read_only=True)
    out = metrics.outcome(d, T)
    tid = d.taxa.id.astype(int).to_numpy()
    t_index = {int(t): i for i, t in enumerate(tid)}
    rid = d.regions.id.astype(int).to_numpy()
    p20, p100, ms, overlaps = [], [], [], []
    G = model.graph_score(d, model.learn_routes(d, T), T)
    for b in places:
        t0 = time.perf_counter()
        ids = cypher_topk(conn, int(rid[b]), T, 100)
        ms.append((time.perf_counter() - t0) * 1000)
        y = np.array([out[t_index[i], b] for i in ids], dtype=bool)
        p20.append(float(y[:20].mean()) if len(y) else 0.0)
        p100.append(float(y[:100].mean()) if len(y) else 0.0)
        # parity with the numpy twin on the same candidates
        idx = metrics.candidates(d, T, b)
        twin = idx[np.argsort(-G[idx, b], kind="stable")][:100]
        twin_ids = set(int(tid[i]) for i in twin)
        overlaps.append(len(twin_ids & set(ids)) / max(1, min(100, len(ids))))
    conn.close()
    return {"p20": float(np.mean(p20)) * 100, "p100": float(np.mean(p100)) * 100,
            "medianQueryMs": float(np.median(ms)), "parityTop100Overlap": float(np.mean(overlaps))}


def verdict(years: dict) -> dict:
    checks = []
    for T in C.TEST_YEARS:
        m = years[str(T)]["methods"]
        g = years[str(T)]["relate"]["p100"]
        checks.append({
            "year": T, "graph": g, "size": m["size"]["p100"], "neighbour": m["neighbour"]["p100"],
            "vsSize": g / m["size"]["p100"], "vsNeighbour": g / m["neighbour"]["p100"],
            "passSize": g >= C.PASS_VS_SIZE * m["size"]["p100"],
            "passNeighbour": g >= C.PASS_VS_NEIGHBOUR * m["neighbour"]["p100"],
        })
    ok = all(c["passSize"] and c["passNeighbour"] for c in checks)
    return {"result": "PASS" if ok else "FAIL", "rule": f"graph >= {C.PASS_VS_SIZE}x size rule and >= "
            f"{C.PASS_VS_NEIGHBOUR}x neighbour rule in hits per 100 picks, in both {C.TEST_YEARS}", "checks": checks}


def run(d: Data) -> dict:
    C.RESULTS.mkdir(exist_ok=True)
    prereg = (C.ROOT / "docs" / "PREREG.md").read_bytes()
    years = {}
    for T in C.CAPSULES:
        t0 = time.time()
        routes = model.learn_routes(d, T)
        scores = {"graph": model.graph_score(d, routes, T), "size": model.size_rule(d, T),
                  "neighbour": model.neighbour_rule(d, T)}
        res = metrics.evaluate(d, T, scores)
        res["role"] = {1980: "tune", 1990: "test", 2000: "test", 2010: "partial"}[T]
        res["relate"] = relate_eval(d, T, res["places"])
        g_idx = d.group_idx
        res["byGroup"] = {}
        for gi, gname in enumerate(C.GROUP_ORDER):
            res["byGroup"][gname] = _group_eval(d, T, scores, g_idx == gi)
        res["places"] = [{"id": int(d.regions.id.iloc[b]), "name": d.regions.name.iloc[b]} for b in res["places"]]
        years[str(T)] = res
        print(f"{T}: graph {res['methods']['graph']['p100']:.2f} (Relate {res['relate']['p100']:.2f}) "
              f"size {res['methods']['size']['p100']:.2f} neighbour {res['methods']['neighbour']['p100']:.2f} "
              f"chance {res['chance_per_100']:.2f} per 100 | {time.time() - t0:.0f}s")
    card = {
        "prereg": {"file": "docs/PREREG.md", "sha256": hashlib.sha256(prereg).hexdigest()},
        "data": {"source": "FirstRecords v4.0", "doi": C.DOI, "licence": C.LICENCE,
                 "records": int(len(d.records)), "species": int(len(d.taxa)), "places": int(len(d.regions))},
        "years": years,
        "verdict": verdict(years),
    }
    (C.RESULTS / "scorecard.json").write_text(json.dumps(card, indent=2) + "\n", encoding="utf-8")
    (C.RESULTS / "RESULTS.md").write_text(render(card), encoding="utf-8")
    print("verdict:", card["verdict"]["result"])
    return card


def _group_eval(d: Data, T: int, scores: dict, mask: np.ndarray) -> dict:
    out = metrics.outcome(d, T)
    vals = {k: [] for k in scores}
    for b in metrics.eval_places(d, T):
        idx = metrics.candidates(d, T, b)
        idx = idx[mask[idx]]
        y = out[idx, b]
        if y.sum() < C.MIN_ARRIVALS:
            continue
        for k, S in scores.items():
            o = np.argsort(-S[idx, b], kind="stable")
            vals[k].append(float(y[o[:100]].mean()))
    return {k: (float(np.mean(v)) * 100 if v else None) for k, v in vals.items()} | {
        "places": len(next(iter(vals.values())))}


def render(card: dict) -> str:
    v = card["verdict"]
    L = [f"# Results: {v['result']}", "",
         f"Pre-registered in [`docs/PREREG.md`](../docs/PREREG.md) (SHA-256 `{card['prereg']['sha256']}`). "
         f"Rule: {v['rule']}.", "",
         "Hits per 100 picks: of each place's top 100 candidates, how many were first recorded there in the next "
         "ten years, averaged over the 30 places with the most records up to that year.", "",
         "| Capsule | Role | Arrivals | Graph, in Relate | Graph, numpy twin | Size rule | Neighbour rule | Chance | Graph AUC | Size AUC | Neighbour AUC |",
         "| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |"]
    for T, y in card["years"].items():
        m = y["methods"]
        L.append(f"| {T} | {y['role']} | {y['arrivals']:,} | **{y['relate']['p100']:.2f}** | {m['graph']['p100']:.2f} | "
                 f"{m['size']['p100']:.2f} | {m['neighbour']['p100']:.2f} | {y['chance_per_100']:.2f} | "
                 f"{m['graph']['auc']:.3f} | {m['size']['auc']:.3f} | {m['neighbour']['auc']:.3f} |")
    L += ["", "## The pass rule, year by year", "",
          "| Year | Graph | Size rule | Graph ÷ size (need 1.5) | Neighbour rule | Graph ÷ neighbour (need 1.25) |",
          "| --- | --- | --- | --- | --- | --- |"]
    for c in v["checks"]:
        L.append(f"| {c['year']} | {c['graph']:.2f} | {c['size']:.2f} | {c['vsSize']:.2f} {'✓' if c['passSize'] else '✗'} | "
                 f"{c['neighbour']:.2f} | {c['vsNeighbour']:.2f} {'✓' if c['passNeighbour'] else '✗'} |")
    L += ["", "## By species group (numpy twin, hits per 100 picks)", "",
          "| Capsule | Group | Graph | Size rule | Neighbour rule | Places |", "| --- | --- | --- | --- | --- | --- |"]
    for T, y in card["years"].items():
        for g, r in y["byGroup"].items():
            f = lambda x: "n/a" if x is None else f"{x:.2f}"
            L.append(f"| {T} | {g} | {f(r['graph'])} | {f(r['size'])} | {f(r['neighbour'])} | {r['places']} |")
    L += ["", "## Relate", "",
          "| Capsule | Median watch-list query (ms) | Top-100 overlap with numpy twin |", "| --- | --- | --- |"]
    for T, y in card["years"].items():
        L.append(f"| {T} | {y['relate']['medianQueryMs']:.0f} | {y['relate']['parityTop100Overlap'] * 100:.1f}% |")
    L += ["", "## Reading this honestly", "",
          "- Within one species group the gain is smaller than overall: often 1.1 to 1.5 times the neighbour rule, "
          "and in 2010 plants the neighbour rule wins. Part of the overall gain comes from routes learning which "
          "kinds of species each place tends to receive.",
          "- Most picks still miss: a first record needs a species to arrive, establish and be noticed and published.",
          "- 2010 is partial: records after 2010 are thin, so its arrivals are undercounted for every method.",
          "- The native flag is a rule of thumb; species native to a place but recorded as foreign elsewhere in its "
          "sub-region (the rock dove in Britain) can still appear as candidates, for every method alike.",
          "- AUC ranks the whole candidate list; the pre-registered metric is the top of the list, which is what a "
          "watch list is for.", ""]
    return "\n".join(L)
