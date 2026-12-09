"""Broken on purpose: break the model's key guards, one at a time, and see which tests notice.

    python scripts/sabotage.py                 # run every breakage, print the table
    python scripts/sabotage.py --only 2 5      # just breakages 2 and 5
    python scripts/sabotage.py --write-docs    # also rewrite the table in apps/docs/content/docs/sabotage.mdx

Each breakage is applied to a temporary copy of the repository (the committed files are never touched; the
read-only raw data is linked, not copied). Two groups of tests run against every broken copy:

  existing   the store and model tests that were there before the oracle (test_pipeline, test_learn_parity,
             test_route_chains, test_verify)
  oracle     pipeline/tests/test_oracle.py: ordinary Python re-deriving the watch list, the route strengths
             and the published hits per 100

A breakage that no test catches is a finding, not a pass. Needs the same Python environment as the tests
(relate-db, numpy, pandas, pytest). Takes about ten minutes.
"""
from __future__ import annotations

import argparse
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
COPY = ["pipeline", "queries", "results", "docs"]
EXISTING = ["pipeline/tests/test_pipeline.py", "pipeline/tests/test_learn_parity.py",
            "pipeline/tests/test_route_chains.py", "pipeline/tests/test_verify.py"]
ORACLE = ["pipeline/tests/test_oracle.py"]
DOC = ROOT / "apps/docs/content/docs/sabotage.mdx"
START, END = "{/* sabotage:start */}", "{/* sabotage:end */}"   # MDX comments: the docs are MDX, where <!-- --> does not parse

# Which oracle tests to run against a breakage (the others cannot see it; this only saves time)
WATCH = "watch_list or full_store or tiger"
LEARN = "rerun"
# (short name, what the guard protects, file, exact text, broken text, oracle tests to run)
BREAKAGES = [
    ("Drop the already-recorded check",
     "A watch list must never offer a species the place already has.",
     "queries/watchlist.cypher",
     "  AND NOT EXISTS { MATCH (t)-[r2:RECORDED_IN]->(b) WHERE r2.year <= $asOf }\n", "\n", WATCH),
    ("Let routes learn from records after the capsule year",
     "A capsule's routes are learned from the ten years before it and nothing later (no leaking the future into a forecast).",
     "queries/learn/03_one_group.cypher",
     "MATCH (a:Region)<-[ra:RECORDED_IN]-(t:Taxon {group: $group})-[rb:RECORDED_IN]->(b:Region)\nWHERE ra.year <= $before AND rb.year > $before AND rb.year <= $until",
     "MATCH (a:Region)<-[ra:RECORDED_IN]-(t:Taxon {group: $group})-[rb:RECORDED_IN]->(b:Region)\nWHERE ra.year <= $before AND rb.year > $before", LEARN),
    ("Ignore the as-of year when scoring",
     "A past list uses only what was recorded by its year, even when the store holds later records.",
     "queries/watchlist.cypher",
     "WHERE r.year <= $asOf AND rt.group = t.group", "WHERE rt.group = t.group", WATCH),
    ("Ignore the species group",
     "A route only carries species of its own group (an insect route is not evidence for a plant).",
     "queries/watchlist.cypher",
     "WHERE r.year <= $asOf AND rt.group = t.group AND", "WHERE r.year <= $asOf AND", WATCH),
    ("Flip the recency weight",
     "A species that reached a source place in the last 20 years counts in full; an old arrival counts 0.3.",
     "queries/watchlist.cypher",
     "THEN 1.0 ELSE 0.3 END", "THEN 0.3 ELSE 1.0 END", WATCH),
    ("Remove the spread tie-break",
     "Where no route separates two species, the more widespread one ranks first.",
     "queries/watchlist.cypher",
     " + 0.000001 * spread AS score", " AS score", WATCH),
    ("Remove the sub-region test from the native flag",
     "A widespread, old species never recorded anywhere in the place's sub-region is probably native there, so it is flagged and ranked last.",
     "queries/watchlist.cypher",
     "AND inSubregion = 0) AS possiblyNative", "AND 1 = 1) AS possiblyNative", WATCH),
]


def link(src: Path, dst: Path) -> None:
    if os.name == "nt":
        subprocess.run(["cmd", "/c", "mklink", "/J", str(dst), str(src)], check=True, stdout=subprocess.DEVNULL)
    else:
        dst.symlink_to(src, target_is_directory=True)


def unlink(dst: Path) -> None:
    if dst.is_symlink() or (os.name == "nt" and dst.exists() and os.path.isjunction(dst)):
        os.rmdir(dst)


def make_copy(tmp: Path) -> Path:
    """A throwaway tree with everything the tests read; only data/raw (large, read-only) is linked."""
    work = tmp / "repo"
    work.mkdir()
    for d in COPY:
        shutil.copytree(ROOT / d, work / d, ignore=shutil.ignore_patterns("__pycache__", ".pytest_cache", "*.egg-info"))
    (work / "data").mkdir()
    for child in (ROOT / "data").iterdir():
        if child.name == "raw":
            link(child, work / "data" / "raw")
        elif child.is_dir():
            shutil.copytree(child, work / "data" / child.name)
        else:
            shutil.copy2(child, work / "data" / child.name)
    return work


def run_tests(work: Path, files: list[str], k: str | None = None) -> dict:
    env = {**os.environ, "PYTHONUTF8": "1", "PYTHONPATH": str(work / "pipeline"), "PYTHONDONTWRITEBYTECODE": "1"}
    t0 = time.time()
    p = subprocess.run([sys.executable, "-m", "pytest", "-q", "--tb=no", "-p", "no:cacheprovider", "-rf", *(["-k", k] if k else []), *files],
                       cwd=work, env=env, capture_output=True, text=True, encoding="utf-8", errors="replace")
    failed = [m.group(1).split("::", 1)[1].split(" - ")[0] for m in re.finditer(r"^FAILED (\S+)", p.stdout, re.M)]
    summary = (re.findall(r"(\d+ (?:failed|passed|error)[^\n]*?) in ", p.stdout) or [p.stdout.strip().splitlines()[-1]])[-1]
    return {"failed": failed, "summary": summary, "code": p.returncode, "seconds": round(time.time() - t0)}


def short(name: str) -> str:
    return name.replace("test_", "", 1).replace("_", " ")


def cell(r: dict) -> str:
    if r["code"] not in (0, 1) or (r["code"] == 1 and not r["failed"]):
        return f"did not run ({r['summary']})"
    if not r["failed"]:
        return "none: nothing fails"
    names = sorted({re.sub(r"\[.*", "", n) for n in r["failed"]})
    return f"{len(r['failed'])} fail: " + "; ".join(short(n) for n in names)


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--only", nargs="*", type=int, help="breakage numbers (1-based) to run")
    ap.add_argument("--skip-baseline", action="store_true", help="do not first run the tests on the unbroken copy (saves a few minutes)")
    ap.add_argument("--write-docs", action="store_true", help=f"rewrite the table in {DOC.relative_to(ROOT)}")
    args = ap.parse_args()
    chosen = args.only or list(range(1, len(BREAKAGES) + 1))
    rows = []
    with tempfile.TemporaryDirectory(prefix="stowaway-sabotage-") as t:
        tmp = Path(t)
        work = make_copy(tmp)
        try:
            if not args.skip_baseline:
                base = {"existing": run_tests(work, EXISTING), "oracle": run_tests(work, ORACLE)}
                print(f"unbroken copy: existing {base['existing']['summary']}; oracle {base['oracle']['summary']}", flush=True)
                if base["existing"]["failed"] or base["oracle"]["failed"] or base["oracle"]["code"] or base["existing"]["code"]:
                    print("the unbroken copy must pass first", file=sys.stderr)
                    return 2
            for n in chosen:
                name, guards, rel, old, new, k = BREAKAGES[n - 1]
                path = work / rel
                original = path.read_text(encoding="utf-8")
                assert original.count(old) == 1, f"breakage {n}: expected text not found exactly once in {rel}"
                path.write_text(original.replace(old, new), encoding="utf-8")
                try:
                    res = {"existing": run_tests(work, EXISTING), "oracle": run_tests(work, ORACLE, k)}
                finally:
                    path.write_text(original, encoding="utf-8")
                rows.append((n, name, guards, rel, res))
                print(f"{n}. {name}: existing -> {cell(res['existing'])}; oracle -> {cell(res['oracle'])}", flush=True)
        finally:
            unlink(work / "data" / "raw")
    table = ["| # | Broken on purpose | What the guard protects | Existing tests | Oracle tests |", "| --- | --- | --- | --- | --- |"]
    for n, name, guards, rel, res in rows:
        table.append(f"| {n} | {name} (`{rel}`) | {guards} | {cell(res['existing'])} | {cell(res['oracle'])} |")
    text = "\n".join(table)
    print("\n" + text)
    uncaught = [n for n, _, _, _, res in rows if not res["existing"]["failed"] and not res["oracle"]["failed"]]
    if uncaught:
        print(f"\nNOT CAUGHT by any test: {uncaught}", file=sys.stderr)
    if args.write_docs:
        page = DOC.read_text(encoding="utf-8")
        a, b = page.index(START) + len(START), page.index(END)
        DOC.write_text(page[:a] + "\n\n" + text + "\n\n" + page[b:], encoding="utf-8")
        print(f"wrote the table into {DOC.relative_to(ROOT)}")
    return 1 if uncaught else 0


if __name__ == "__main__":
    sys.exit(main())
