"""The impact count (results/IMPACT.md) agrees with the registered scorecard."""
import json
from pathlib import Path

from stowaway import config as C

ROOT = Path(__file__).resolve().parents[2]
im = json.loads((ROOT / "results" / "impact.json").read_text(encoding="utf-8"))
card = json.loads((ROOT / "results" / "scorecard.json").read_text(encoding="utf-8"))


def test_hits_are_hits_per_100_times_picks():
    for T in C.TEST_YEARS:
        y, published = im["years"][str(T)], card["years"][str(T)]["relate"]["p100"]
        assert y["places"] == len(card["years"][str(T)]["places"])
        assert y["pairs"] == round(published / 100 * y["picks"])
        assert abs(y["hitsPer100"] - published) < 0.005


def test_totals_add_up():
    assert im["pairs"] == sum(y["pairs"] for y in im["years"].values())
    for y in im["years"].values():
        assert y["pairs"] == sum(len(p["hits"]) for p in y["perPlace"])
        assert y["distinctSpecies"] == len({h["id"] for p in y["perPlace"] for h in p["hits"]})
    assert max(y["distinctSpecies"] for y in im["years"].values()) <= im["distinctSpecies"] <= im["pairs"]


def test_every_hit_arrived_in_the_ten_years_after_its_list():
    for p in (p for y in im["years"].values() for p in y["perPlace"]):
        for h in p["hits"]:
            assert h["listYear"] < h["firstRecorded"] <= h["listYear"] + C.WINDOW
            assert 1 <= h["rank"] <= 100


def test_examples_are_hits_with_a_common_name():
    assert len(im["examples"]) == 4
    for e in im["examples"]:
        place = next(p for p in im["years"][str(e["year"])]["perPlace"] if p["name"] == e["place"])
        ids = {h["id"] for h in place["hits"]}
        assert e["species"] and all(s["common"] and s["id"] in ids for s in e["species"])


def test_report_is_generated_from_the_json():
    from stowaway.impact import render
    text = (ROOT / "results" / "IMPACT.md").read_text(encoding="utf-8")
    assert text == render(im)
    assert "Exploratory and post-hoc" in text
