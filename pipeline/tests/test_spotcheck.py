"""stowaway spotcheck: a fixed-seed sample of the registered back-test's hits, each a real hit, each traced."""
import json
from pathlib import Path

import pandas as pd
import pytest
import relate

from stowaway import config as C, spotcheck as S

ROOT = Path(__file__).resolve().parents[2]
impact = json.loads((ROOT / "results" / "impact.json").read_text(encoding="utf-8"))
HITS = S.all_hits(impact)


def test_hits_are_the_registered_tests_hits():
    card = json.loads((ROOT / "results" / "scorecard.json").read_text(encoding="utf-8"))
    for T in C.TEST_YEARS:
        n = sum(1 for h in HITS if h["listYear"] == T)
        assert n == round(card["years"][str(T)]["relate"]["p100"] / 100 * impact["years"][str(T)]["picks"])


def test_sample_is_reproducible_and_seeded():
    a, b = S.sample(HITS), S.sample(HITS)
    assert a == b and len(a) == 30 and len({(h["listYear"], h["placeId"], h["speciesId"]) for h in a}) == 30
    assert S.sample(HITS, seed=S.SEED + 1) != a
    assert a == sorted(a, key=lambda h: (h["listYear"], h["placeId"], h["rank"]))
    committed = json.loads((ROOT / "results" / "spot-check.json").read_text(encoding="utf-8"))
    assert [{k: s[k] for k in a[0]} for s in committed["sample"]] == a   # the committed page is this sample


def test_every_sampled_hit_is_a_hit_under_the_registered_grading():
    full = relate.connect(str(C.DATA / "stowaway.rl"), read_only=True)
    caps = {T: relate.connect(str(C.DATA / "capsules" / f"{T}.rl"), read_only=True) for T in C.TEST_YEARS}
    try:
        for h in S.sample(HITS):
            assert S.check_graded(h, caps[h["listYear"]], full) == [], h
        # and the check can fail: a species that did not arrive in the window is not accepted
        bad = dict(S.sample(HITS)[0], firstRecorded=S.sample(HITS)[0]["firstRecorded"] + 1)
        assert S.check_graded(bad, caps[bad["listYear"]], full)
    finally:
        for c in caps.values():
            c.close()
        full.close()


def test_trace_finds_the_earliest_kept_row_and_its_sources():
    cols = ["taxonID", "locationID", "occurrenceStatus", "confidenceFirstRecordEvent", "firstRecordEvent",
            "verbatimLocation", "verbatimFirstRecordEvent", "establishmentMeans", "datasetName", "bibliographicCitation"]
    raw = pd.DataFrame([
        ("7", "3", "present", "high confidence", "1995", "Spain (north)", "1995", "introduced", "", "Paper A (2001)"),
        ("7", "3", "present", "high confidence", "1995", "Spain", "1995", "introduced", "DB", "Paper B (2010)"),
        ("7", "3", "present", "high confidence", "1998", "Spain", "1998", "introduced", "", "Paper C"),
        ("7", "3", "absent", "high confidence", "1990", "Spain", "1990", "", "", "Dropped: absent"),
        ("7", "3", "present", "low confidence", "1991", "Spain", "1991", "", "", "Dropped: low confidence"),
        ("7", "4", "present", "high confidence", "1980", "Elsewhere", "1980", "", "", "Other place"),
    ], columns=cols)
    t = S.trace({"speciesId": 7, "placeId": 3}, S.clean(raw))
    assert t["found"] and t["year"] == 1995 and t["rows"] == 3 and t["sameYearRows"] == 2
    assert {s["bibliographicCitation"] for s in t["sources"]} == {"Paper A (2001)", "Paper B (2010)"}
    assert not S.trace({"speciesId": 9, "placeId": 3}, S.clean(raw))["found"]


def test_the_committed_report_is_generated_from_the_json_and_every_row_traced():
    r = json.loads((ROOT / "results" / "spot-check.json").read_text(encoding="utf-8"))
    assert (ROOT / "results" / "SPOT-CHECK.md").read_text(encoding="utf-8") == S.render(r)
    assert r["sampleSize"] == 30 and r["allChecksPassed"]
    for s in r["sample"]:
        assert s["problems"] == [] and s["trace"]["found"] and s["trace"]["year"] == s["firstRecorded"] and s["trace"]["sources"]
