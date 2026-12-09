"""The ablation (results/ABLATION.md) agrees with the registered scorecard and the stored robustness run."""
import json
from pathlib import Path

from stowaway import config as C

ROOT = Path(__file__).resolve().parents[2]
ab = json.loads((ROOT / "results" / "ablation.json").read_text(encoding="utf-8"))
card = json.loads((ROOT / "results" / "scorecard.json").read_text(encoding="utf-8"))
rb = json.loads((ROOT / "results" / "robustness.json").read_text(encoding="utf-8"))
rows = {r["key"]: r for r in ab["rows"]}


def test_full_row_is_the_registered_result():
    for T in C.TEST_YEARS:
        assert abs(rows["full"]["hits"][str(T)] - card["years"][str(T)]["relate"]["p100"]) < 1e-9


def test_no_routes_is_the_size_rule():
    for T in C.TEST_YEARS:
        assert abs(rows["no_routes"]["hits"][str(T)] - card["years"][str(T)]["methods"]["size"]["p100"]) < 1e-9


def test_shuffled_row_is_the_stored_robustness_result():
    for T in C.TEST_YEARS:
        assert rows["shuffled"]["hits"][str(T)] == rb["placebo"][str(T)]["placeboMean"]


def test_rows_shared_with_the_robustness_ablations_agree():
    shared = {"no_recency": "No recency: old and new sources count the same", "one_group": "One set of routes for all species groups",
              "no_pruning": "No pruning: every route kept", "no_smoothing": "No smoothing of small samples",
              "no_strengths": "Same strength on every kept route"}
    for key, name in shared.items():
        for T in C.TEST_YEARS:
            assert abs(rows[key]["hits"][str(T)] - rb["ablations"][name][str(T)]) < 1e-9, (key, T)


def test_changes_are_differences_from_the_full_model():
    for r in ab["rows"]:
        for y, full in rows["full"]["hits"].items():
            assert abs(r["change"][y] - (r["hits"][y] - full)) < 1e-9
            assert abs(r["changePct"][y] - 100 * r["change"][y] / full) < 1e-9


def test_report_is_generated_from_the_json():
    from stowaway.ablate import render
    assert (ROOT / "results" / "ABLATION.md").read_text(encoding="utf-8") == render(ab)


def test_report_says_it_is_exploratory():
    assert "Exploratory and post-hoc" in (ROOT / "results" / "ABLATION.md").read_text(encoding="utf-8")
