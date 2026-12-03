"""The robustness report is consistent with the registered scorecard and with itself."""
import json
from pathlib import Path

from stowaway import config as C

ROOT = Path(__file__).resolve().parents[2]
rb = json.loads((ROOT / "results" / "robustness.json").read_text())
card = json.loads((ROOT / "results" / "scorecard.json").read_text())


def test_registered_cell_matches_the_scorecard():
    cell = next(c for c in rb["sensitivity"]["cells"]
                if (c["SHRINK"], c["OLD_WEIGHT"], c["RECENT_YEARS"]) == (C.SHRINK, C.OLD_WEIGHT, C.RECENT_YEARS))
    for T in C.TEST_YEARS:
        assert abs(cell["years"][str(T)]["graph"] - card["years"][str(T)]["methods"]["graph"]["p100"]) < 1e-9
        assert abs(rb["uncertainty"][str(T)]["graph"]["mean"] - card["years"][str(T)]["relate"]["p100"]) < 1e-9
        assert abs(rb["placebo"][str(T)]["real"] - card["years"][str(T)]["relate"]["p100"]) < 1e-9


def test_pass_flags_follow_the_registered_rule():
    for c in rb["sensitivity"]["cells"]:
        ok = all(y["vsSize"] >= C.PASS_VS_SIZE and y["vsNeighbour"] >= C.PASS_VS_NEIGHBOUR for y in c["years"].values())
        assert c["pass"] == ok
    assert rb["sensitivity"]["passed"] == sum(c["pass"] for c in rb["sensitivity"]["cells"])


def test_report_is_generated_from_the_json():
    from stowaway.robustness import render
    assert (ROOT / "results" / "ROBUSTNESS.md").read_text() == render(rb)


def test_shuffled_routes_do_worse_than_real_routes():
    for T in C.TEST_YEARS:
        assert rb["placebo"][str(T)]["placeboMax"] < rb["placebo"][str(T)]["real"]
