"""Learn routes inside Relate, with the Cypher in queries/learn/.

`model.learn_routes` (numpy) and this module compute the same thing. The stores are built with this
one, so the whole model, learning and scoring, runs in Relate; numpy is the cross-check
(pipeline/tests/test_learn_parity.py).
"""
from __future__ import annotations

import time

from . import config as C

LEARN = C.QUERIES / "learn"


def statements(name: str) -> list[str]:
    text = "\n".join(l for l in (LEARN / name).read_text(encoding="utf-8").splitlines() if not l.strip().startswith("//"))
    return [s.strip() for s in text.split(";") if s.strip()]


def learn(conn, as_of: int, verbose: bool = False) -> dict:
    """Write ROUTE relationships for capsule `as_of` into an open, writable store that holds
    every first record up to `as_of` (later records are ignored by the year filters)."""
    until = min(as_of, C.ROUTES_LEARNED_UNTIL)
    before = until - C.WINDOW
    t0 = time.time()
    p = {"before": before, "until": until}
    for s in statements("01_all_species.cypher"):
        conn.execute(s, {k: v for k, v in p.items() if f"${k}" in s})
    base_row = conn.execute(statements("02_base_rate.cypher")[0]).fetchone()
    base = float(base_row["base"])
    for group in C.GROUP_ORDER:
        gp = {**p, "asOf": as_of, "group": group, "shrink": C.SHRINK, "keep": C.ROUTES_PER_TARGET, "base": base}
        for s in statements("03_one_group.cypher"):
            conn.execute(s, {k: v for k, v in gp.items() if f"${k}" in s})
    for s in statements("04_cleanup.cypher"):
        conn.execute(s)
    n = conn.execute("MATCH ()-[r:ROUTE {asOf: $T, learnedBy: 'relate'}]->() RETURN count(r) AS n", {"T": as_of}).fetchone()["n"]
    if verbose:
        print(f"  routes for {as_of}: base rate {base:.6f} ({base_row['moved']} moves / {base_row['eligible']} chances), "
              f"{n} routes, {time.time() - t0:.1f}s")
    return {"asOf": as_of, "base": base, "routes": int(n), "seconds": round(time.time() - t0, 1)}
