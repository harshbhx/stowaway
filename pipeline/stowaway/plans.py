"""Relate's own query plans for the queries the site leans on, read from the sealed 2000 capsule.

`EXPLAIN <query>` returns the plan (schema relate.plan/v1) without running the query: operators, the index each one
reads, and Relate's row estimates. The regression test (tests/test_plans.py) asserts what each plan is, and
scripts/plans-doc.py writes the same plans into the docs page. Stores are opened read-only.
"""
from __future__ import annotations

from pathlib import Path

import relate

from . import config as C

ROOT = Path(__file__).resolve().parents[2]
CAPSULE = ROOT / "data" / "capsules" / "2000.rl"

# the queries, with the parameters the site asks them with (Spain, as of 2000), and what each plan is for
PLANNED = [
    ("watchlist", {"place": 80, "asOf": 2000, "limit": 10, "group": "insects", "fine": None},
     "The watch list: foreign species not yet in Spain, ranked by the routes into it."),
    ("reveal", {"place": 80, "asOf": 2000, "ids": [1, 2, 3]},
     "Which of the listed species arrived in the next ten years."),
    ("routes_into", {"place": 80, "asOf": 2000, "limit": 10},
     "The strongest routes into a place."),
    ("where_next", {"taxon": 5, "asOf": 2000, "limit": 10},
     "The watch list turned around: where one species is likely to go."),
    ("species_path", {"id": 5},
     "One species' journey, place by place."),
    ("neighbour_rule", {"place": 80, "asOf": 2000, "limit": 10, "group": "insects", "fine": None},
     "The neighbour-rule baseline the watch list is scored against."),
    ("search_species", {"text": "tiger mosquito", "limit": 5},
     "Full-text search by common name."),
]


def explain(name: str, params: dict, path: Path = CAPSULE) -> dict:
    """The plan Relate reports for queries/<name>.cypher, from a store opened read-only."""
    conn = relate.connect(str(path), read_only=True)
    try:
        cur = conn.execute("EXPLAIN " + (C.QUERIES / f"{name}.cypher").read_text(encoding="utf-8"), params)
        plan = cur.consume().plan
    finally:
        conn.close()
    if not plan or plan.get("schema") != "relate.plan/v1":
        raise RuntimeError(f"no relate.plan/v1 plan for {name}")
    return plan


def operators(node: dict) -> list[dict]:
    """Every operator in the tree, parents before children (fused steps included)."""
    return [node] + [o for ch in node["children"] for o in operators(ch)]
