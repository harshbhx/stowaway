"""Write apps/docs/content/docs/plans.mdx: the plans Relate reports for the queries the site leans on.

Each plan is Relate's own `EXPLAIN` (schema relate.plan/v1) for queries/<name>.cypher on the sealed 2000 capsule, opened
read-only. Run from the repository root:

    PYTHONPATH=pipeline python scripts/plans-doc.py           # write the page
    PYTHONPATH=pipeline python scripts/plans-doc.py --check   # exit 1 if the page differs from the plans

The page is generated: edit this script, not the page.
"""
from __future__ import annotations

import sys
from pathlib import Path

from stowaway import plans as P

OUT = P.ROOT / "apps" / "docs" / "content" / "docs" / "plans.mdx"
REPO = "https://github.com/harshbhx/stowaway/blob/main"


def tree(node: dict, prefix: str = "", last: bool = True, top: bool = True) -> list[str]:
    """The plan as text: operator, what it does, and Relate's row estimate; fused steps listed under their operator."""
    est = node.get("estimated_rows")
    head = node["operator"] + (f"  [{node['details']}]" if node["details"] else "") + (f"  est {est:,} rows" if est is not None else "")
    lines = [head if top else prefix + ("└─ " if last else "├─ ") + head]
    pad = "" if top else prefix + ("   " if last else "│  ")
    kids = node["children"]
    for i, c in enumerate(kids):
        if c.get("fused_into"):
            e = c.get("estimated_rows")
            lines.append(f"{pad}   · fused: {c['operator']} [{c['details']}]" + (f"  est {e:,} rows" if e is not None else ""))
        else:
            lines += tree(c, pad, i == len(kids) - 1, False)
    return lines


def indexes(plan: dict) -> list[str]:
    out = []
    for o in P.operators(plan["root"]):
        d = o["details"]
        if " INDEX " in d and not o.get("fused_into"):
            out.append(d.split(", ")[0].replace(" WHERE", " where"))
        elif d.startswith("db.index."):
            out.append(d.replace("()", ""))
    return list(dict.fromkeys(out))


def render() -> str:
    parts = [
        "---",
        "title: How Relate answers each query",
        'description: "The plan Relate reports for the queries the site leans on: which index each one reads, the operators it runs and the rows it expects. Generated from Relate itself and checked in CI."',
        "---",
        "",
        "Relate can tell you how it will answer a query. Put `EXPLAIN` in front of a statement and Relate returns its plan, in a structured form (`relate.plan/v1`): the operators, the index each one reads and the rows it expects. With `PROFILE` it runs the statement and adds what it measured: rows, database hits and time per operator.",
        "",
        "The site shows this live. Under every number, [Run it yourself](/docs/queries) has a **Plan** link that opens the query in the [engine room](https://stowaway.byharsh.cv/engine) with its **Plan** view: Relate profiles the query in your tab and draws its operators, with the index each one uses.",
        "",
        "This page is the same thing written down. Each plan below is Relate's `EXPLAIN` for the query on the sealed 2000 capsule (`data/capsules/2000.rl`, opened read-only), for Spain as of 2000. [`pipeline/tests/test_plans.py`](" + REPO + "/pipeline/tests/test_plans.py) asserts on every one of them, so a change that turns an index seek into a scan fails CI, and a script writes this page (`scripts/plans-doc.py --check`, and a test, fail if it has gone stale).",
        "",
        "## Reading a plan",
        "",
        "- Read from the bottom up: each operator hands rows to the one above it, and `ProduceResults` returns them.",
        "- `NodeIndexSeek` finds nodes through an index: `RANGE INDEX b:Region(id) WHERE id = $place` is the range index on `Region.id`, asked for one place. A `NodeByLabelScan` would read every node of a label, which is what the indexes are there to avoid.",
        "- A step marked *fused* runs inside the operator above it: Relate lists it so you can see the seek and the expand, and runs them as one.",
        "- `est` is Relate's own estimate of the rows an operator produces. `EXPLAIN` does not run the query, so there are no measured numbers here; the engine room's Plan view adds them.",
        "",
    ]
    for name, params, why in P.PLANNED:
        plan = P.explain(name, params)
        shown = ", ".join(f"`${k}` = `{v!r}`".replace("None", "null") for k, v in params.items())
        idx = indexes(plan)
        parts += [
            f"## `{name}`",
            "",
            f"{why} Source: [`queries/{name}.cypher`]({REPO}/queries/{name}.cypher). Parameters: {shown}.",
            "",
            ("Indexes read: " + "; ".join(f"`{i}`" for i in idx) + ".") if idx else "Indexes read: none. This plan starts from the capsule's records and routes, not from an index.",
            "",
            "```text",
            *tree(plan["root"]),
            "```",
            "",
        ]
    parts += [
        "## One known quirk",
        "",
        "A query that filters on a point (the \"near the border\" query, `queries/near_border.cypher`) uses a POINT index, and Relate can report that seek as a `NodeByLabelScan`, with notices that do not apply. We reported it as [relatedb/relate#1449](https://github.com/relatedb/relate/issues/1449); the Relate team fixed it on `main` in [#1511](https://github.com/relatedb/relate/pull/1511) on 9 December, which is not yet in a release, and STOWAWAY pins 1.5.0. The Plan view shows what Relate reports and says so beside it; the regression test does not count it as a scan.",
        "",
    ]
    return "\n".join(parts)


def main(argv: list[str]) -> int:
    text = render()
    if "--check" in argv:
        have = OUT.read_text(encoding="utf-8") if OUT.exists() else ""
        if have != text:
            print(f"{OUT.relative_to(P.ROOT)} is out of date: run PYTHONPATH=pipeline python scripts/plans-doc.py", file=sys.stderr)
            return 1
        print("plans page is up to date")
        return 0
    OUT.write_text(text, encoding="utf-8", newline="\n")
    print(f"wrote {OUT.relative_to(P.ROOT)}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
