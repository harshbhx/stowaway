"""Tune ROUTES_PER_TARGET and the native flag on the 1980 capsule only (see docs/PREREG.md).

Run: python pipeline/tune_1980.py   Output is committed as results/tuning-1980.txt.
"""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from stowaway import config as C, data, model, metrics

d = data.load()
T = 1980
print(f"records {len(d.records)}  taxa {len(d.taxa)}  places {len(d.regions)}  (tuning on {T} only)")
for k in (10, 20, 40, 80, 268):
    C.ROUTES_PER_TARGET = k
    r = model.learn_routes(d, T)
    G = model.graph_score(d, r, T)
    for ex in (False, True):
        res = metrics.evaluate(d, T, {"graph": G, "size": model.size_rule(d, T), "neighbour": model.neighbour_rule(d, T)}, exclude_native=ex)
        m = res["methods"]
        print(f"K={k:3d} native_filter={ex!s:5s} graph P@20 {m['graph']['p20']:5.2f} P@100 {m['graph']['p100']:5.2f} AUC {m['graph']['auc']:.3f} | "
              f"size P@100 {m['size']['p100']:5.2f} AUC {m['size']['auc']:.3f} | neighbour P@100 {m['neighbour']['p100']:5.2f} | "
              f"chance {res['chance_per_100']:.2f} | places {len(res['places'])} arrivals {res['arrivals']}")

print("\nTie-break: graph score + 1e-6 x number of places the species is in (falls back to the size rule where no kept route reaches)")
for k in (40, 80):
    C.ROUTES_PER_TARGET = k
    r = model.learn_routes(d, T)
    G = model.graph_score(d, r, T) + 1e-6 * model.size_rule(d, T)
    res = metrics.evaluate(d, T, {"graph": G, "size": model.size_rule(d, T), "neighbour": model.neighbour_rule(d, T)}, exclude_native=True)
    m = res["methods"]
    print(f"K={k:3d} tiebreak graph P@20 {m['graph']['p20']:5.2f} P@100 {m['graph']['p100']:5.2f} AUC {m['graph']['auc']:.3f} | size P@100 {m['size']['p100']:5.2f} AUC {m['size']['auc']:.3f} | neighbour P@100 {m['neighbour']['p100']:5.2f} AUC {m['neighbour']['auc']:.3f}")
