"""The headline numbers STOWAWAY states, read from the committed files that hold them.

    python -m stowaway.facts                     write results/facts.json and the numbers table in JUDGE.md
    python -m stowaway.facts --check [FILE ...]  recompute every fact; exit 1 if facts.json or the JUDGE.md table is
                                                 stale, or README.md, JUDGE.md (or FILE ...) states a number wrongly
    python -m stowaway.facts --verify-log LOG    compare a saved `stowaway verify` output with the one in JUDGE.md

No value here is typed by hand: each is read from results/, data/, the store itself or the test suite, and the
sources are checked against each other on the way. A doc states a fact where one of the phrases in stated.py matches
it; the number it gives must equal the fact to the decimals it shows (8.17, 8.2 and "about 8" all match 8.1667; 8.18
doesn't), so a stale number in the docs fails pipeline/tests/test_facts.py and CI.
"""
from __future__ import annotations

import hashlib
import json
import re
import subprocess
import sys
from pathlib import Path

from . import config as C
from .stated import YEARS, compare_verify_log, published_hashes, scan
from .stated import between as _between, expected_verify, same  # noqa: F401  (used by the tests through this module)

OUT = C.RESULTS / "facts.json"
JUDGE = C.ROOT / "JUDGE.md"
README = C.ROOT / "README.md"
TESTS = C.ROOT / "pipeline" / "tests"
TABLE_START, TABLE_END = "<!-- facts:start -->", "<!-- facts:end -->"
SC, RB = "`results/scorecard.json`", "`results/robustness.json`"
EVALUATE = "`stowaway evaluate` (downloads FirstRecords, re-runs the back-test, rewrites the file)"
ROBUST = "`stowaway robustness` (downloads FirstRecords; seed 20261203)"


def _read(rel: str) -> str:
    return (C.ROOT / rel).read_text(encoding="utf-8")


def _json(rel: str):
    return json.loads(_read(rel))


def _sha(rel: str) -> str:
    return hashlib.sha256((C.ROOT / rel).read_bytes()).hexdigest()


def _need(ok: bool, what: str) -> None:
    if not ok:
        raise ValueError(f"the committed files disagree: {what}")


def store_counts() -> dict[str, int]:
    """Count the graph in data/stowaway.rl itself, read-only."""
    import relate

    conn = relate.connect(str(C.DATA / "stowaway.rl"), read_only=True)
    try:
        def n(q: str) -> int:
            return int(conn.execute(q).fetchone()["n"])

        return {
            "records": n("MATCH ()-[r:RECORDED_IN]->() RETURN count(r) AS n"),
            "species": n("MATCH (t:Taxon) RETURN count(t) AS n"),
            "places": n("MATCH (p:Region) RETURN count(p) AS n"),
            "nodes": n("MATCH (x) RETURN count(x) AS n"),
            "relationships": n("MATCH ()-[r]->() RETURN count(r) AS n"),
            "routes": n("MATCH ()-[r:ROUTE]->() RETURN count(r) AS n"),
            "seen_in": n("MATCH ()-[r:SEEN_IN]->() RETURN count(r) AS n"),
        }
    finally:
        conn.close()


def count_pipeline_tests() -> int:
    """How many tests `pytest pipeline/tests` runs, as pytest itself collects them (needs pipeline[dev])."""
    cmd = [sys.executable, "-m", "pytest", "--collect-only", "-q", "-p", "no:cacheprovider", str(TESTS)]
    out = subprocess.run(cmd, cwd=C.ROOT, capture_output=True, text=True, check=False)
    m = re.search(r"(\d+) tests? collected", out.stdout)
    if not m:
        raise RuntimeError("couldn't count the pipeline tests; install pytest with: pip install -e \"pipeline[dev]\"\n"
                           + out.stdout[-2000:] + out.stderr[-2000:])
    return int(m.group(1))


def verify_check_count(build: dict) -> int:
    """The checks `stowaway verify` runs (verify.py): the pre-registration, each store and the sealed forecast by
    SHA-256, each capsule sealed, two per test year, and the verdict. test_verify.py runs it and reads the count."""
    return 1 + len(build["sha256"]) + 1 + len(C.CAPSULES) + 2 * len(C.TEST_YEARS) + 1


# (section, claim, how the table shows it, where it is held, the command that reproduces it). Every {key} is a fact.
CLAIMS: list[tuple[str, str, str, str, str]] = [
    ("The data and the graph", "First records in the graph", "{records}",
     f"`data/stowaway.rl`; {SC} `data.records`; `data/BUILD.json` `full.records`",
     '`relate -d data/stowaway.rl --read-only "MATCH ()-[r:RECORDED_IN]->() RETURN count(r)"`'),
    ("The data and the graph", "Species", "{species}",
     f"`data/stowaway.rl`; {SC} `data.species`; `data/BUILD.json` `full.taxa`",
     '`relate -d data/stowaway.rl --read-only "MATCH (t:Taxon) RETURN count(t)"`'),
    ("The data and the graph", "Places (countries, islands, large regions)", "{places}",
     f"`data/stowaway.rl`; {SC} `data.places`; `data/BUILD.json` `full.regions`",
     '`relate -d data/stowaway.rl --read-only "MATCH (p:Region) RETURN count(p)"`'),
    ("The data and the graph", "Nodes and relationships in the store", "{nodes} nodes, {relationships} relationships",
     "`data/stowaway.rl`",
     '`relate -d data/stowaway.rl --read-only "MATCH ()-[r]->() RETURN type(r), count(r)"`'),
    ("The data and the graph", "Learned routes (`ROUTE` edges, all five years)", "{routes}",
     "`data/stowaway.rl`; `data/BUILD.json` `full.routes`",
     '`relate -d data/stowaway.rl --read-only "MATCH ()-[r:ROUTE]->() RETURN count(r)"`'),
    ("The data and the graph", "GBIF evidence (`SEEN_IN` edges, full store only)", "{seen_in}",
     "`data/stowaway.rl`; `data/BUILD.json` `full.seenIn`",
     '`relate -d data/stowaway.rl --read-only "MATCH ()-[r:SEEN_IN]->() RETURN count(r)"`'),

    ("The registered test (hits per 100 picks in each place's top 100)", "Places scored in each test year",
     "{places_scored}", f"{SC} `years.<year>.places`", "`stowaway verify` (\"over 30 places\")"),
    ("The registered test (hits per 100 picks in each place's top 100)", "Graph, in Relate",
     "{graph_p100_1990} (1990), {graph_p100_2000} (2000)", f"{SC} `years.<year>.relate.p100`",
     "`stowaway verify` (re-runs `watchlist.cypher` on each sealed capsule)"),
    ("The registered test (hits per 100 picks in each place's top 100)", "Size rule",
     "{size_p100_1990} (1990), {size_p100_2000} (2000)", f"{SC} `years.<year>.methods.size.p100`", EVALUATE),
    ("The registered test (hits per 100 picks in each place's top 100)", "Neighbour rule",
     "{neighbour_p100_1990} (1990), {neighbour_p100_2000} (2000)", f"{SC} `years.<year>.methods.neighbour.p100`",
     EVALUATE),
    ("The registered test (hits per 100 picks in each place's top 100)", "Chance",
     "{chance_1990} (1990), {chance_2000} (2000)", f"{SC} `years.<year>.chance_per_100`", EVALUATE),
    ("The registered test (hits per 100 picks in each place's top 100)", "Graph ÷ size rule",
     "{vs_size_1990} (1990), {vs_size_2000} (2000)", f"{SC} `verdict.checks[].vsSize`", "`stowaway verify`"),
    ("The registered test (hits per 100 picks in each place's top 100)", "Graph ÷ neighbour rule",
     "{vs_neighbour_1990} (1990), {vs_neighbour_2000} (2000)", f"{SC} `verdict.checks[].vsNeighbour`",
     "`stowaway verify`"),
    ("The registered test (hits per 100 picks in each place's top 100)", "The bars, fixed in advance",
     "{bar_size} × the size rule, {bar_neighbour} × the neighbour rule, in both years",
     "`docs/PREREG.md` (Pass rule); `pipeline/stowaway/config.py`", "`stowaway verify` (\"needs 1.5x\")"),
    ("The registered test (hits per 100 picks in each place's top 100)", "Verdict", "{verdict}",
     f"{SC} `verdict.result`", "`stowaway verify`"),
    ("The registered test (hits per 100 picks in each place's top 100)",
     "Start page: of STOWAWAY's top 20 picks as of 2000, how many arrived (\"about 6 in every 100\")",
     "{graph_p20_2000} per 100, against {size_p20_2000} for the size rule",
     f"{SC} `years.2000.relate.p20`, `years.2000.methods.size.p20`", EVALUATE),

    ("Stress tests (exploratory, defined after the test)", "Other settings that pass the registered rule",
     "{settings_passed} of {settings_total}", f"{RB} `sensitivity.passed`, `sensitivity.total`", ROBUST),
    ("Stress tests (exploratory, defined after the test)", "Worst margins over those settings",
     "{worst_vs_size} × the size rule, {worst_vs_neighbour} × the neighbour rule", f"{RB} `sensitivity.worst`",
     ROBUST),
    ("Stress tests (exploratory, defined after the test)", "Graph ÷ size rule, 95% interval over places",
     "{vs_size_ci_low_1990} to {vs_size_ci_high_1990} (1990), {vs_size_ci_low_2000} to {vs_size_ci_high_2000} (2000)",
     f"{RB} `uncertainty.<year>.vsSize.ci`", ROBUST),
    ("Stress tests (exploratory, defined after the test)", "Places where the graph beats the size rule",
     "{wins_vs_size_1990} (1990), {wins_vs_size_2000} (2000)", f"{RB} `uncertainty.<year>.signVsSize.wins`", ROBUST),
    ("Stress tests (exploratory, defined after the test)", "Places where the graph beats the neighbour rule",
     "{wins_vs_neighbour_1990} (1990), {wins_vs_neighbour_2000} (2000)",
     f"{RB} `uncertainty.<year>.signVsNeighbour.wins`", ROBUST),
    ("Stress tests (exploratory, defined after the test)",
     "Shuffled routes (same strengths, random sources): hits per 100, average of {shuffle_runs}",
     "{shuffled_1990} (1990), {shuffled_2000} (2000); best shuffle {shuffled_best_1990} and {shuffled_best_2000}",
     f"{RB} `placebo.<year>.placeboMean`, `placeboMax`, `runs`", ROBUST),
    ("Stress tests (exploratory, defined after the test)",
     "Every place with enough arrivals: graph ÷ size rule and ÷ neighbour rule",
     "{breadth_vs_size_1990} and {breadth_vs_neighbour_1990} over {breadth_places_1990} places (1990), "
     "{breadth_vs_size_2000} and {breadth_vs_neighbour_2000} over {breadth_places_2000} (2000)",
     f"{RB} `breadth.<year>.all`", ROBUST),
    ("Stress tests (exploratory, defined after the test)", "Scored places in Europe",
     "{europe_places} of {places_scored}", f"{RB} `byContinent.<year>.Europe.places`", ROBUST),
    ("Stress tests (exploratory, defined after the test)",
     "Stepping-stone places: how far species new in a top-10 place spread, against others",
     "{hubs_ratio_1990} times (1990), {hubs_ratio_2000} times (2000)", "`results/HUBS.md`",
     "`python pipeline/scripts/hubs_check.py` (committed files only)"),

    ("Hashes, the sealed forecast and the checks", "SHA-256 of the pre-registration", "`{prereg_sha256}`",
     f"`docs/PREREG.md` itself; {SC} `prereg.sha256`",
     "`stowaway verify`, or `sha256sum docs/PREREG.md` (PowerShell: `Get-FileHash docs/PREREG.md`)"),
    ("Hashes, the sealed forecast and the checks", "SHA-256 of the sealed forecast", "`{forecast_sha256}`",
     "`results/forecasts-2023.json` itself; `results/FORECASTS.md`",
     "`stowaway verify`, or `sha256sum results/forecasts-2023.json`"),
    ("Hashes, the sealed forecast and the checks", "SHA-256 of the store the forecast was sealed against",
     "`{store_sha256}`", "`data/stowaway.rl` itself; `data/BUILD.json` `sha256`",
     "`stowaway verify`, or `sha256sum data/stowaway.rl`"),
    ("Hashes, the sealed forecast and the checks", "Sealed lists and picks, for 2024 to 2033",
     "{forecast_lists} lists, {forecast_picks} picks", "`results/forecasts-2023.json` `lists`",
     "`pytest pipeline/tests/test_forecasts.py` (a sample), `stowaway forecasts` (all, about 10 minutes)"),
    ("Hashes, the sealed forecast and the checks", "Checks in `stowaway verify`", "{verify_checks}",
     "`pipeline/stowaway/verify.py`", "`stowaway verify` (its summary box)"),
    ("Hashes, the sealed forecast and the checks", "Pipeline tests", "{pipeline_tests}", "`pipeline/tests/`",
     "`pytest pipeline/tests --collect-only -q`"),
]


def _shown(value, decimals: int | None) -> str:
    if isinstance(value, str):
        return value
    if isinstance(value, int):
        return f"{value:,}"
    return f"{value:.{decimals}f}"


def read(test_count: int | None = None) -> dict[str, dict]:
    """Every fact, from its source files, after checking the sources agree. Pass test_count to skip collecting."""
    card = _json("results/scorecard.json")
    rb = _json("results/robustness.json")
    build = _json("data/BUILD.json")
    seal = _json("results/forecasts-2023.json")
    full = build["full"]
    store = store_counts()
    F: dict[str, tuple] = {}  # key -> (value, decimals)

    _need(store["records"] == card["data"]["records"] == full["records"], "record counts")
    _need(store["species"] == card["data"]["species"] == full["taxa"], "species counts")
    _need(store["places"] == card["data"]["places"] == full["regions"], "place counts")
    _need(store["routes"] == full["routes"] and store["seen_in"] == full["seenIn"], "route or SEEN_IN counts")
    for k, v in store.items():
        F[k] = (v, 0)

    places = {len(card["years"][str(T)]["places"]) for T in YEARS}
    _need(len(places) == 1, "places scored per test year")
    F["places_scored"] = (places.pop(), 0)
    checks = {c["year"]: c for c in card["verdict"]["checks"]}
    for T in YEARS:
        y = card["years"][str(T)]
        _need(y["relate"]["p100"] == checks[T]["graph"], f"{T} graph hits per 100")
        F[f"graph_p100_{T}"] = (y["relate"]["p100"], 2)
        F[f"size_p100_{T}"] = (y["methods"]["size"]["p100"], 2)
        F[f"neighbour_p100_{T}"] = (y["methods"]["neighbour"]["p100"], 2)
        F[f"chance_{T}"] = (y["chance_per_100"], 2)
    for T in YEARS:
        g, s, n = checks[T]["graph"], checks[T]["size"], checks[T]["neighbour"]
        _need(abs(checks[T]["vsSize"] - g / s) < 1e-9 and abs(checks[T]["vsNeighbour"] - g / n) < 1e-9, f"{T} ratios")
        F[f"vs_size_{T}"] = (checks[T]["vsSize"], 2)
        F[f"vs_neighbour_{T}"] = (checks[T]["vsNeighbour"], 2)
    _need(f"{C.PASS_VS_SIZE}x size rule" in card["verdict"]["rule"]
          and f"{C.PASS_VS_NEIGHBOUR}x neighbour rule" in card["verdict"]["rule"], "the pass rule")
    F["bar_size"] = (C.PASS_VS_SIZE, 1)
    F["bar_neighbour"] = (C.PASS_VS_NEIGHBOUR, 2)
    F["verdict"] = (card["verdict"]["result"], None)
    F["graph_p20_2000"] = (card["years"]["2000"]["relate"]["p20"], 2)
    F["size_p20_2000"] = (card["years"]["2000"]["methods"]["size"]["p20"], 2)

    sens = rb["sensitivity"]
    _need(sens["passed"] == sum(c["pass"] for c in sens["cells"]) and sens["total"] == len(sens["cells"]), "the grid")
    F["settings_passed"] = (sens["passed"], 0)
    F["settings_total"] = (sens["total"], 0)
    F["worst_vs_size"] = (min(sens["worst"][str(T)]["vsSize"] for T in YEARS), 2)
    F["worst_vs_neighbour"] = (min(sens["worst"][str(T)]["vsNeighbour"] for T in YEARS), 2)
    for T in YEARS:
        u = rb["uncertainty"][str(T)]
        F[f"vs_size_ci_low_{T}"] = (u["vsSize"]["ci"][0], 2)
        F[f"vs_size_ci_high_{T}"] = (u["vsSize"]["ci"][1], 2)
    for T in YEARS:
        F[f"wins_vs_size_{T}"] = (rb["uncertainty"][str(T)]["signVsSize"]["wins"], 0)
    for T in YEARS:
        F[f"wins_vs_neighbour_{T}"] = (rb["uncertainty"][str(T)]["signVsNeighbour"]["wins"], 0)
    runs = {rb["placebo"][str(T)]["runs"] for T in YEARS}
    _need(len(runs) == 1, "shuffle runs")
    F["shuffle_runs"] = (runs.pop(), 0)
    for T in YEARS:
        F[f"shuffled_{T}"] = (rb["placebo"][str(T)]["placeboMean"], 2)
    for T in YEARS:
        F[f"shuffled_best_{T}"] = (rb["placebo"][str(T)]["placeboMax"], 2)
    for T in YEARS:
        b = rb["breadth"][str(T)]["all"]
        F[f"breadth_vs_size_{T}"] = (b["vsSize"], 2)
        F[f"breadth_vs_neighbour_{T}"] = (b["vsNeighbour"], 2)
        F[f"breadth_places_{T}"] = (b["places"], 0)
    europe = {rb["byContinent"][str(T)]["Europe"]["places"] for T in YEARS}
    _need(len(europe) == 1, "places in Europe per test year")
    F["europe_places"] = (europe.pop(), 0)
    hubs = dict(re.findall(r"## As of (\d{4}).*?\nRatio (\d+\.\d+)", _read("results/HUBS.md"), re.S))
    for T in YEARS:
        F[f"hubs_ratio_{T}"] = (float(hubs[str(T)]), len(hubs[str(T)].split(".")[1]))

    from .verify import FORECAST_SHA

    prereg, forecast, store_sha = _sha("docs/PREREG.md"), _sha("results/forecasts-2023.json"), _sha("data/stowaway.rl")
    _need(prereg == card["prereg"]["sha256"], "the pre-registration's SHA-256 and the scorecard's")
    _need(forecast == FORECAST_SHA and forecast in _read("results/FORECASTS.md"), "the sealed forecast's SHA-256")
    _need(store_sha == build["sha256"]["data/stowaway.rl"] == seal["store"]["sha256"], "the store's SHA-256")
    F["prereg_sha256"] = (prereg, None)
    F["forecast_sha256"] = (forecast, None)
    F["store_sha256"] = (store_sha, None)
    F["forecast_lists"] = (len(seal["lists"]), 0)
    F["forecast_picks"] = (sum(len(x["picks"]) for x in seal["lists"]), 0)
    F["verify_checks"] = (verify_check_count(build), 0)
    F["pipeline_tests"] = (count_pipeline_tests() if test_count is None else test_count, 0)

    shown = {k: _shown(*v) for k, v in F.items()}
    facts: dict[str, dict] = {}
    for section, claim, show, source, reproduce in CLAIMS:
        for key in re.findall(r"\{(\w+)\}", claim + " " + show):
            if key in facts:
                continue
            facts[key] = {"value": F.pop(key)[0], "shown": shown[key], "claim": f"{section}: {claim.format(**shown)}",
                          "source": source, "reproduce": reproduce}
    _need(not F, f"facts with no claim: {sorted(F)}")
    return facts


def document(facts: dict) -> str:
    doc = {
        "about": "Every headline number STOWAWAY states, read from the committed files that hold it. Written by "
                 "`python -m stowaway.facts`, never by hand; pipeline/tests/test_facts.py fails if this file, "
                 "README.md or JUDGE.md disagrees with the sources.",
        "facts": facts,
    }
    return json.dumps(doc, indent=1, ensure_ascii=False) + "\n"


def table(facts: dict) -> str:
    """The numbers table in JUDGE.md, between its markers."""
    values = {k: f["shown"] for k, f in facts.items()}
    lines, section = [], None
    for sec, claim, show, source, reproduce in CLAIMS:
        if sec != section:
            if section is not None:
                lines.append("")
            lines += [f"**{sec}**", "", "| Claim | Number | Held in | Reproduce with |", "| --- | --- | --- | --- |"]
            section = sec
        lines.append(f"| {claim.format(**values)} | {show.format(**values)} | {source} | {reproduce} |")
    return "\n".join(lines)


def with_table(judge: str, facts: dict) -> str:
    if _between(judge, TABLE_START, TABLE_END) is None:
        raise ValueError(f"JUDGE.md has no {TABLE_START} ... {TABLE_END} block")
    i, j = judge.find(TABLE_START), judge.find(TABLE_END)
    return judge[: i + len(TABLE_START)] + "\n" + table(facts) + "\n" + judge[j:]


# --- entry point -------------------------------------------------------------------------------------------------

def check(extra: list[Path], facts: dict | None = None) -> list[str]:
    facts = facts or read()
    problems = []
    if not OUT.exists() or OUT.read_text(encoding="utf-8") != document(facts):
        problems.append("results/facts.json is stale: run python -m stowaway.facts")
    judge = JUDGE.read_text(encoding="utf-8") if JUDGE.exists() else ""
    if _between(judge, TABLE_START, TABLE_END) != table(facts):
        problems.append("the numbers table in JUDGE.md is stale: run python -m stowaway.facts")
    hashes = published_hashes()
    for path in [README, JUDGE, *extra]:
        if path.exists():
            rel = path.resolve().relative_to(C.ROOT).as_posix() if path.resolve().is_relative_to(C.ROOT) else str(path)
            problems += [str(s) for s in scan(path.read_text(encoding="utf-8"), facts, rel, hashes) if not s.ok]
    return problems


def main(argv: list[str] | None = None) -> None:
    import argparse

    ap = argparse.ArgumentParser(prog="python -m stowaway.facts", description=__doc__.split("\n\n")[0])
    ap.add_argument("--check", nargs="*", metavar="FILE", help="check instead of write; scan FILE too")
    ap.add_argument("--verify-log", metavar="LOG", help="compare a saved `stowaway verify` output with JUDGE.md's")
    a = ap.parse_args(argv)
    if a.verify_log:
        diff = compare_verify_log(Path(a.verify_log).read_bytes(), JUDGE.read_text(encoding="utf-8"))
        print("\n".join(diff) if diff else "stowaway verify printed what JUDGE.md says it prints.")
        sys.exit(1 if diff else 0)
    facts = read()
    if a.check is not None:
        problems = check([Path(p) for p in a.check], facts)
        for key, f in facts.items():
            print(f"  {key:26} {f['shown']}")
        print("\n".join(problems) if problems else f"\n{len(facts)} facts, all current, and every doc states them right.")
        sys.exit(1 if problems else 0)
    OUT.write_text(document(facts), encoding="utf-8", newline="\n")
    if JUDGE.exists():
        text = JUDGE.read_text(encoding="utf-8")
        new = with_table(text, facts)
        if new != text:
            JUDGE.write_text(new, encoding="utf-8", newline="\n")
    print(f"wrote {OUT.relative_to(C.ROOT).as_posix()} ({len(facts)} facts) and the table in JUDGE.md")


if __name__ == "__main__":
    main()
