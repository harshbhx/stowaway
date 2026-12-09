"""What the docs state, and whether they state it right: the phrases that carry each fact in README.md and
JUDGE.md, and the `stowaway verify` output JUDGE.md shows. Used by stowaway.facts and pipeline/tests/test_facts.py.
"""
from __future__ import annotations

import hashlib
import json
import re
from dataclasses import dataclass

from . import config as C

YEARS = tuple(C.TEST_YEARS)
VERIFY_START, VERIFY_END = "<!-- verify:start -->", "<!-- verify:end -->"


def between(text: str, start: str, end: str) -> str | None:
    """The text between two markers, or None if they aren't there."""
    i, j = text.find(start), text.find(end)
    if i < 0 or j < i:
        return None
    return text[i + len(start):j].strip("\n")


# --- what the docs state -----------------------------------------------------------------------------------------

N = r"\**(\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?)\**"   # a number, maybe bold, maybe with thousands separators
BIG = r"(?<![\d,.])(\d{2,3},\d{3}|\d{5,6})"                  # 10,000 or more: the graph's sizes
ROW_END = r"\s*\|\s*$"


def _phrases() -> list[tuple[str, tuple[str | None, ...]]]:
    P: list[tuple[str, tuple]] = [
        # the data and the graph
        (rf"{BIG} first (?:records|sightings)\b", ("records",)),
        (rf"RECORDED_IN[^|\n`]{{0,40}}?(?:<br/>|`)\s*{N}", ("records",)),
        (rf"{BIG} (?:foreign )?species\b", ("species",)),
        (rf"\(:Taxon\)`?\s*(?:<br/>)?\s*{N}", ("species",)),
        (rf"(?:any of|species in|records (?:from|in)|[Ss]earch) {N} places\b", ("places",)),
        (rf"{N} countries(?:,| and) islands", ("places",)),
        (rf"\(:Region\)`?\s*(?:<br/>)?\s*{N}", ("places",)),
        (rf"{N} places keep records", ("places",)),
        (rf"{BIG} nodes\b", ("nodes",)),
        (rf"{BIG} relationships\b", ("relationships",)),
        (rf"ROUTE[^|\n`]{{0,60}}?(?:<br/>|`)\s*{N}", ("routes",)),
        (rf"SEEN_IN[^|\n`]{{0,40}}?(?:<br/>|`)\s*{N}", ("seen_in",)),
        # the registered test
        (rf"{N} and {N} times as many (?:real )?arrivals as the size rule", ("vs_size_1990", "vs_size_2000")),
        (rf"{N} and {N} times as many (?:real arrivals )?as the neighbour rule",
         ("vs_neighbour_1990", "vs_neighbour_2000")),
        (rf"{N} times \(1990\) and {N} times \(2000\)", ("vs_size_1990", "vs_size_2000")),
        (rf"{N} to {N} times the [\"“]?most widespread", ("vs_size_1990", "vs_size_2000")),
        (rf"at least {N} times the size rule(?:'s)? and (?:at least )?{N} times the neighbour rule",
         ("bar_size", "bar_neighbour")),
        (rf"size rule \((?:needed|the bar was) {N}\)", ("bar_size",)),
        (rf"neighbour rule \((?:needed|the bar was) {N}\)", ("bar_neighbour",)),
        (rf"bars of {N} and {N}", ("bar_size", "bar_neighbour")),
        (rf"averaged over the {N} places", ("places_scored",)),
        (rf"for each of the {N} (?:registered )?places", ("places_scored",)),
        (rf"{N} of the {N} scored places are in Europe", ("europe_places", "places_scored")),
        (r"Result: \**(PASS|FAIL)\b", ("verdict",)),
        (r"verdict: (PASS|FAIL)\b", ("verdict",)),
        (rf"about {N} in every 100 species named", ("graph_p20_2000",)),
        (rf"[Aa]t best about {N} of every 100", ("graph_p100_1990",)),
        # stress tests
        (rf"{N} of {N} (?:other )?settings", ("settings_passed", "settings_total")),
        (rf"at {N} other settings", ("settings_total",)),
        (rf"[Ww]orst margins {N} and {N}", ("worst_vs_size", "worst_vs_neighbour")),
        (rf"[Gg]raph ÷ size rule:? {N} to {N} \(1990\),? {N} to {N} \(2000\)",
         ("vs_size_ci_low_1990", "vs_size_ci_high_1990", "vs_size_ci_low_2000", "vs_size_ci_high_2000")),
        (rf"random places score {N} and {N}", ("shuffled_1990", "shuffled_2000")),
        (rf"average of {N} shuffles", ("shuffle_runs",)),
        (rf"the ratios are {N} and {N} \(1990\),? {N} and {N} \(2000\)",
         ("breadth_vs_size_1990", "breadth_vs_neighbour_1990", "breadth_vs_size_2000", "breadth_vs_neighbour_2000")),
        (rf"beats the size rule in {N} of {N} places in 1990 and {N} of {N} in 2000, and the neighbour rule in {N} "
         rf"and {N}", ("wins_vs_size_1990", "places_scored", "wins_vs_size_2000", "places_scored",
                       "wins_vs_neighbour_1990", "wins_vs_neighbour_2000")),
        (rf"spread {N} times as far as others in 1990 and {N} times in 2000", ("hubs_ratio_1990", "hubs_ratio_2000")),
        # the sealed forecast and the checks
        (r"(?<![\d,.])(\d,\d{3}|\d{4}) lists\b", ("forecast_lists",)),
        (r"(?<![\d,.])(\d{2},\d{3}|\d{5}) picks\b", ("forecast_picks",)),
        (rf"{N} of {N} checks hold", ("verify_checks", "verify_checks")),
        (rf"(?<![\d.,]){N} checks\b", ("verify_checks",)),
        (rf"{N} pipeline tests", ("pipeline_tests",)),
        (rf"^\| Pipeline(?: tests)? \| {N} \|", ("pipeline_tests",)),  # a table row of test counts
    ]
    for T in YEARS:
        P += [
            # a year's row: | 1990 | test | 2,413 | 8.17 | 3.47 | 3.93 | 0.44 |, the role and arrivals optional
            (rf"^\|\s*{T}\s*\|(?:\s*\**(?:test|tune|tuning|partial)\**\s*\|)?(?:\s*\d[\d,]*\s*\|)?"
             rf"\s*{N}\s*\|\s*{N}\s*\|\s*{N}\s*\|\s*{N}{ROW_END}",
             (f"graph_p100_{T}", f"size_p100_{T}", f"neighbour_p100_{T}", f"chance_{T}")),
            (rf"^\|\s*{T}\s*\|\s*{N}\s*✓\s*\|\s*{N}\s*✓{ROW_END}", (f"vs_size_{T}", f"vs_neighbour_{T}")),
            (rf"{T}: graph hits per 100: {N} recomputed, {N} published, over {N} places",
             (f"graph_p100_{T}", f"graph_p100_{T}", "places_scored")),
            (rf"{T}: beats both rules by the registered margins: {N}x the size rule \(needs {N}x\), "
             rf"{N}x the neighbour rule \(needs {N}x\)", (f"vs_size_{T}", "bar_size", f"vs_neighbour_{T}", "bar_neighbour")),
        ]
    # a method's row, 1990 then 2000: | Size rule | 3.47 | 2.07 |
    for label, key in [(r"Routes learned in Relate|Graph, in Relate|Full model \(registered\)|Registered model",
                        "graph_p100"), (r"Shuffled routes", "shuffled"), (r"Neighbour rule", "neighbour_p100"),
                       (r"Size rule", "size_p100"), (r"Chance", "chance")]:
        P.append((rf"^\|\s*\**(?:{label})[^|\n]*\|\s*{N}\s*\|\s*{N}{ROW_END}", (f"{key}_1990", f"{key}_2000")))
    return P


PHRASES = [(re.compile(rx, re.M), keys) for rx, keys in _phrases()]
HASH64 = re.compile(r"(?<![0-9a-f])[0-9a-f]{64}(?![0-9a-f])")
HASH16 = re.compile(r"(?<![0-9a-f])([0-9a-f]{16})(?:…|\.\.\.)")


@dataclass(frozen=True)
class Stated:
    file: str
    line: int
    key: str
    text: str
    ok: bool
    want: str

    def __str__(self) -> str:
        return f"{self.file}:{self.line}: {self.key} stated as {self.text!r}; the files say {self.want}"


def same(text: str, value) -> bool:
    """Does a number written in a doc state this value, to the decimals it shows?"""
    if isinstance(value, str):
        return text == value
    x = text.replace(",", "")
    if isinstance(value, int):
        return "." not in x and int(x) == value
    decimals = len(x.split(".")[1]) if "." in x else 0
    return abs(float(x) - value) <= 0.5 * 10 ** -decimals + 1e-9


def published_hashes() -> set[str]:
    """The SHA-256 of the pre-registration, the sealed forecast and every store."""
    sha = lambda rel: hashlib.sha256((C.ROOT / rel).read_bytes()).hexdigest()  # noqa: E731
    build = json.loads((C.DATA / "BUILD.json").read_text(encoding="utf-8"))
    return {sha("docs/PREREG.md"), sha("results/forecasts-2023.json"), *build["sha256"].values()}


IGNORE = "facts-ignore"


def ignored_lines(text: str) -> set[int]:
    """Lines a `facts-ignore` marker (an HTML or MDX comment giving its reason) says are not this project's numbers: the
    marker's own line and the block right after it (from the next non-blank line to the next blank one), for a table
    or a sentence that quotes someone else's figures, or uses a year that reads like a count."""
    lines = text.split("\n")
    out: set[int] = set()
    for i, l in enumerate(lines):
        if IGNORE not in l:
            continue
        out.add(i + 1)
        j = i + 1
        while j < len(lines) and not lines[j].strip():
            j += 1
        while j < len(lines) and lines[j].strip():
            out.add(j + 1)
            j += 1
    return out


def scan(text: str, facts: dict, name: str, hashes: set[str] | None = None) -> list[Stated]:
    """Every place the text states a fact, and whether it states it right."""
    line = lambda pos: text.count("\n", 0, pos) + 1  # noqa: E731
    out: dict[tuple, Stated] = {}
    skip = ignored_lines(text)
    for rx, keys in PHRASES:
        for m in rx.finditer(text):
            for i, key in enumerate(keys, 1):
                got = m.group(i)
                if key is None or got is None:
                    continue
                st = Stated(name, line(m.start(i)), key, got, same(got, facts[key]["value"]), facts[key]["shown"])
                if st.line not in skip:
                    out.setdefault((st.line, key, got), st)
    if hashes is not None:
        for m in HASH64.finditer(text):
            st = Stated(name, line(m.start()), "sha256", m.group(), m.group() in hashes, "one of the published hashes")
            out.setdefault((st.line, "sha256", m.group()), st)
        for m in HASH16.finditer(text):
            ok = any(h.startswith(m.group(1)) for h in hashes)
            out.setdefault((line(m.start()), "sha256", m.group(1)),
                           Stated(name, line(m.start()), "sha256 prefix", m.group(1), ok, "a published hash's prefix"))
    return sorted(out.values(), key=lambda s: (s.line, s.key))


# --- the verify output in JUDGE.md -------------------------------------------------------------------------------

def _normal(lines: list[str]) -> list[str]:
    """Timings vary (every check prints its own), and a pipe on Windows carries the … after each hash prefix in its own code page (one byte that
    PowerShell may decode as another letter): compare everything else."""
    out = []
    for s in lines:
        s = re.sub(r"\b\d+(?:\.\d+)? s\b", "… s", s.rstrip())
        s = re.sub(r"\s{2,}", " ", s)   # columns and the summary box are padded to the width of the numbers
        s = re.sub(r"(?<![0-9a-f])([0-9a-f]{16})[^\x00-\x7f]+", r"\1…", s)
        if s:
            out.append(s)
    return out


def expected_verify(judge: str) -> list[str]:
    block = between(judge, VERIFY_START, VERIFY_END)
    if block is None:
        raise ValueError(f"JUDGE.md has no {VERIFY_START} ... {VERIFY_END} block")
    body = re.search(r"```[a-z]*\n(.*?)```", block, re.S)
    return _normal(body.group(1).splitlines() if body else [])


def compare_verify_log(log: bytes, judge: str) -> list[str]:
    """Differences between a saved `stowaway verify` output and JUDGE.md's; empty when they agree."""
    want = expected_verify(judge)
    got = _normal(log.decode("utf-8-sig", errors="replace").splitlines())
    if want and got[-len(want):] == want:
        return []
    diff = [f"expected: {w!r}\n     got: {g!r}" for w, g in zip(want[::-1], got[::-1]) if w != g][::-1]
    return diff or [f"expected the last {len(want)} lines JUDGE.md shows, got {len(got)} lines"]
