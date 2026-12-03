"""stowaway verify: check the published result from the committed files alone, in a few seconds.

No download, no rebuild. It checks that

1. the pre-registration, the stores and the sealed forecasts are the files whose SHA-256 were published,
2. each sealed capsule holds nothing after its year,
3. the registered test's Relate numbers come out again: for 1990 and 2000, queries/watchlist.cypher runs on
   the sealed capsule for each of the 30 registered places, and queries/reveal.cypher on the full store
   counts which of the top 100 were first recorded there in the next ten years,
4. the verdict follows from those numbers and the baselines under the rule in docs/PREREG.md.

Exits 0 when every check holds, 1 otherwise.
"""
from __future__ import annotations

import hashlib
import json
import sys
import time

import relate

from . import config as C

FORECAST_SHA = "33a574379721a06901f0b9bc5dfe32481f6d01ff0125e742bfe77a04a259acc5"
TOLERANCE = 0.005  # hits per 100, for rounding in the published scorecard


def _sha(path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def _topk(conn, place: int, T: int, k: int = 100) -> list[int]:
    q = (C.QUERIES / "watchlist.cypher").read_text()
    rows = conn.execute(q, {"place": place, "asOf": T, "limit": k + 60, "group": None, "fine": None}).fetchall()
    return [int(r["id"]) for r in rows if not r["possiblyNative"]][:k]


def run() -> bool:
    card = json.loads((C.RESULTS / "scorecard.json").read_text())
    build = json.loads((C.DATA / "BUILD.json").read_text())
    checks: list[tuple[str, bool, str]] = []

    def check(name: str, ok: bool, detail: str) -> None:
        checks.append((name, ok, detail))
        print(f"  {'ok  ' if ok else 'FAIL'}  {name}: {detail}", flush=True)

    print("Files")
    prereg = _sha(C.ROOT / "docs" / "PREREG.md")
    check("pre-registration unchanged", prereg == card["prereg"]["sha256"], f"docs/PREREG.md {prereg[:16]}…")
    for rel, want in build["sha256"].items():
        got = _sha(C.ROOT / rel)
        check(f"{rel} is the built store", got == want, f"{got[:16]}…")
    got = _sha(C.RESULTS / "forecasts-2023.json")
    check("sealed forecasts unchanged", got == FORECAST_SHA, f"results/forecasts-2023.json {got[:16]}…")

    print("Capsules")
    for T in C.CAPSULES:
        conn = relate.connect(str(C.DATA / "capsules" / f"{T}.rl"), read_only=True)
        latest = conn.execute("MATCH ()-[r:RECORDED_IN]->() RETURN max(r.year) AS y").fetchall()[0]["y"]
        conn.close()
        check(f"{T} capsule is sealed", latest is not None and latest <= T, f"latest record {latest}")

    print("The registered test, in Relate")
    full = relate.connect(str(C.DATA / "stowaway.rl"), read_only=True)
    reveal = (C.QUERIES / "reveal.cypher").read_text()
    verdict = []
    for T in C.TEST_YEARS:
        t0 = time.time()
        y = card["years"][str(T)]
        cap = relate.connect(str(C.DATA / "capsules" / f"{T}.rl"), read_only=True)
        hits = []
        for p in y["places"]:
            ids = _topk(cap, int(p["id"]), T)
            got = full.execute(reveal, {"place": int(p["id"]), "asOf": T, "ids": ids}).fetchall() if ids else []
            hits.append(len(got) / len(ids) if ids else 0.0)
        cap.close()
        p100 = 100 * sum(hits) / len(hits)
        published = y["relate"]["p100"]
        check(f"{T}: graph hits per 100", abs(p100 - published) <= TOLERANCE,
              f"{p100:.2f} recomputed, {published:.2f} published, over {len(hits)} places in {time.time() - t0:.1f} s")
        size, nb = y["methods"]["size"]["p100"], y["methods"]["neighbour"]["p100"]
        passed = p100 >= C.PASS_VS_SIZE * size and p100 >= C.PASS_VS_NEIGHBOUR * nb
        verdict.append(passed)
        check(f"{T}: beats both rules by the registered margins", passed,
              f"{p100 / size:.2f}x the size rule (needs {C.PASS_VS_SIZE}x), {p100 / nb:.2f}x the neighbour rule (needs {C.PASS_VS_NEIGHBOUR}x)")
    full.close()
    result = "PASS" if all(verdict) else "FAIL"
    check("verdict", result == card["verdict"]["result"], f"{result}, as published")

    failed = [c for c in checks if not c[1]]
    print(f"\n{len(checks) - len(failed)} of {len(checks)} checks hold." + (" Result: PASS, reproduced." if not failed else " Some checks failed."))
    return not failed


def main() -> None:
    sys.exit(0 if run() else 1)
