"""The split of the graph's and the neighbour rule's picks (results/BEYOND.md): logic on small fixtures, then the stored result."""
import json
from pathlib import Path

import numpy as np
import pandas as pd

from stowaway import config as C
from stowaway.beyond import classify_pick, fine_groups, rate, split_place

ROOT = Path(__file__).resolve().parents[2]


def test_split_on_a_small_fixture():
    # six candidates; graph prefers 0,1,2 and the neighbour rule prefers 1,2,3 (top 3 each)
    sg = np.array([.9, .8, .7, .1, .2, .3])
    sn = np.array([.1, .9, .8, .7, .2, .3])
    y = np.array([1, 0, 1, 1, 0, 0], dtype=bool)
    r = split_place(sg, sn, y, 3)
    assert sorted(r["obvious"]["pos"]) == [1, 2]
    assert list(r["graphOnly"]["pos"]) == [0]
    assert list(r["neighbourOnly"]["pos"]) == [3]
    assert (r["obvious"]["picks"], r["obvious"]["hits"]) == (2, 1)
    assert (r["graphOnly"]["picks"], r["graphOnly"]["hits"]) == (1, 1)
    assert (r["neighbourOnly"]["picks"], r["neighbourOnly"]["hits"]) == (1, 1)
    assert r["graphAll"]["hits"] == 2 and r["neighbourAll"]["hits"] == 2


def test_parts_add_up_and_identical_rankings_have_no_exclusive_picks():
    rng = np.random.default_rng(1)
    s, y = rng.random(50), rng.random(50) < .2
    r = split_place(s, s, y, 10)
    assert r["graphOnly"]["picks"] == 0 and r["neighbourOnly"]["picks"] == 0 and r["obvious"]["picks"] == 10
    sg, sn = rng.random(50), rng.random(50)
    r = split_place(sg, sn, y, 10)
    assert r["obvious"]["picks"] + r["graphOnly"]["picks"] == 10 == r["obvious"]["picks"] + r["neighbourOnly"]["picks"]
    assert r["obvious"]["hits"] + r["graphOnly"]["hits"] == r["graphAll"]["hits"]


def test_rate_and_empty_part():
    assert rate(0, 0) is None and rate(200, 13) == 6.5


def test_fine_groups():
    t = pd.DataFrame({"taxaGroup": ["Insects", "SAR", "", "", "Vascular plants", "Amphibians", "Fungi"],
                      "kingdom": ["Animalia", "Chromista", "Fungi", "Animalia", "Plantae", "Animalia", "Fungi"]})
    assert list(fine_groups(t)) == ["Insects", "Fungi and oomycetes", "Fungi and oomycetes", "Other", "Vascular plants", "Other", "Fungi and oomycetes"]


def test_stored_result_agrees_with_the_registered_scorecard():
    b = json.loads((ROOT / "results" / "beyond.json").read_text(encoding="utf-8"))
    card = json.loads((ROOT / "results" / "scorecard.json").read_text(encoding="utf-8"))
    for T in C.TEST_YEARS:
        y = b["beyond"]["k"]["100"]["years"][str(T)]
        assert abs(y["graphAll"]["per100"] - card["years"][str(T)]["relate"]["p100"]) < 1e-9
        assert y["obvious"]["hits"] + y["graphOnly"]["hits"] == y["graphAll"]["hits"]
    assert "Exploratory and post-hoc" in (ROOT / "results" / "BEYOND.md").read_text(encoding="utf-8")


def test_classify_pick_by_strongest_route_distance_and_share():
    # place 0 in Europe; sources 1 (Europe, near), 2 (Asia, far), 3 (Asia, far)
    cont = np.array(["Europe", "Europe", "Asia", "Asia"])
    lat = np.radians([50.0, 48.0, 35.0, 36.0])
    lon = np.radians([10.0, 11.0, 100.0, 101.0])
    assert classify_pick(np.array([0, 0.5, 0.2, 0.2]), 0, cont, lat, lon) == ("same continent", "under 1,500 km", "mostly same continent")
    # the biggest single source is in Asia, but the two Asian sources together carry most of the score
    assert classify_pick(np.array([0, 0.3, 0.35, 0.34]), 0, cont, lat, lon) == ("other continent", "over 5,000 km", "mostly other continents")
    assert classify_pick(np.zeros(4), 0, cont, lat, lon) is None


def test_stored_continent_split_adds_back_and_same_continent_beats_other():
    b = json.loads((ROOT / "results" / "beyond.json").read_text(encoding="utf-8"))
    card = json.loads((ROOT / "results" / "scorecard.json").read_text(encoding="utf-8"))
    c = b["continents"]
    for T in C.TEST_YEARS:
        y = c["years"][str(T)]
        assert abs(y["per100"] - card["years"][str(T)]["relate"]["p100"]) < 1e-9
        for kind in ("strongest", "distance", "share"):
            cells = y["cells"][kind]
            assert sum(v[0] for v in cells.values()) == y["picks"] - (y["cells"]["strongest"].get("no route", [0])[0] if kind != "strongest" else 0)
        s = y["cells"]["strongest"]
        same, other = s["same continent"], s["other continent"]
        assert same[1] / same[0] > other[1] / other[0], T
    pooled = c["pooled"]["strongest"]
    assert sum(v[0] for v in pooled.values()) == sum(c["years"][str(T)]["picks"] for T in C.TEST_YEARS)
    assert "## C. Routes within and between continents" in (ROOT / "results" / "BEYOND.md").read_text(encoding="utf-8")


def test_abs_band_pads_and_counts_both_hemispheres():
    from stowaway.latitude import abs_band, qkey
    assert abs_band(46.0, 49.0, 2.0) == (44.0, 51.0)
    assert abs_band(-47.0, -34.0, 2.0) == (32.0, 49.0)      # southern place: same band in absolute latitude
    assert abs_band(-9.0, 5.0, 2.0) == (0.0, 11.0)          # a band over the equator starts at 0
    assert abs_band(80.0, 89.0, 2.0) == (78.0, 90.0)        # clipped at the pole
    assert qkey("2014023", 2023, (44.0, 51.0)) == "2014023|2023|44.0|51.0"


def test_stored_latitude_split_adds_back_and_reads_the_cache():
    b = json.loads((ROOT / "results" / "beyond.json").read_text(encoding="utf-8"))
    card = json.loads((ROOT / "results" / "scorecard.json").read_text(encoding="utf-8"))
    lat = b["latitudes"]
    for T in C.TEST_YEARS:
        y = lat["years"][str(T)]
        assert abs(y["per100"] - card["years"][str(T)]["relate"]["p100"]) < 1e-9
        cells = y["cells"]["band"]
        assert sum(v[0] for v in cells.values()) == y["picks"] and sum(v[1] for v in cells.values()) == y["hits"]
    cache = json.loads((ROOT / "results" / "latitude-check.json").read_text(encoding="utf-8"))
    assert cache["failed"] == 0 and len(cache["counts"]) == lat["settings"]["counts"]
    assert (cache["margin"], cache["minRecords"]) == (lat["settings"]["marginDegrees"], lat["settings"]["minRecords"])
    assert "## D. A climate proxy" in (ROOT / "results" / "BEYOND.md").read_text(encoding="utf-8")
