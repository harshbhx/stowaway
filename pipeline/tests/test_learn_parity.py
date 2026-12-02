"""Route learning: Relate (queries/learn/) and the numpy twin agree, and sealed capsules agree with the full store."""
from pathlib import Path

import numpy as np
import pytest
import relate

from stowaway import config as C, data, model

ROOT = Path(__file__).resolve().parents[2]
ROUTES = "MATCH (a:Region)-[r:ROUTE {asOf: $T}]->(b:Region) RETURN a.id AS a, b.id AS b, r.group AS g, r.q AS q, r.moved AS m, r.eligible AS e"


def routes(path, T):
    conn = relate.connect(str(ROOT / path), read_only=True)
    try:
        return {(r["a"], r["b"], r["g"]): (r["q"], r["m"], r["e"]) for r in conn.execute(ROUTES, {"T": T}).fetchall()}
    finally:
        conn.close()


@pytest.fixture(scope="module")
def d():
    return data.load()


@pytest.mark.parametrize("T", C.CAPSULES)
def test_capsule_routes_equal_full_store_routes(T):
    """A capsule learns routes from its own records only. They must equal the full store's routes
    for that year, which proves those were not shaped by anything after the capsule's year."""
    assert routes(f"data/capsules/{T}.rl", T) == routes("data/stowaway.rl", T)


@pytest.mark.parametrize("T", [1990, 2000])
def test_numpy_twin_learns_the_same_routes(d, T):
    store = routes("data/stowaway.rl", T)
    rt = model.learn_routes(d, T)
    rid = d.regions.id.astype(int).to_numpy()
    twin = {}
    for g, name in enumerate(C.GROUP_ORDER):
        for a, b in zip(*np.nonzero(rt.q[g])):
            twin[(int(rid[a]), int(rid[b]), name)] = (float(rt.q[g, a, b]), int(rt.moved[g, a, b]), int(rt.eligible[g, a, b]))
    assert twin.keys() == store.keys()
    for k, (q, m, e) in store.items():
        tq, tm, te = twin[k]
        assert (m, e) == (tm, te)
        assert abs(q - tq) <= 1e-6
