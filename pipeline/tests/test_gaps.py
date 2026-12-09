"""stowaway gaps: the counts are right on small tables, and results/GAPS.md is the rendering of results/gaps.json."""
import json
from pathlib import Path

import numpy as np
import pandas as pd

from stowaway import gaps

ROOT = Path(__file__).resolve().parents[2]


def test_places_with_few_records():
    regions = pd.DataFrame({"name": ["A", "B", "C", "D"]})
    rec = pd.DataFrame({"region_idx": [0] * 60 + [1] * 12 + [2] * 9 + [3] * 1})
    p = gaps.places_by_records(rec, regions)
    assert p["places"] == 4 and p["max"] == 60
    assert p["fewerThan"] == {"10": 2, "50": 3}
    assert p["fewerThan10"] == ["C", "D"] and p["fewest"][0] == {"place": "D", "records": 1}


def test_records_per_year_fills_missing_years():
    rec = pd.DataFrame({"year": [1850, 2000, 2000, 2012, 2021]})
    y = gaps.records_per_year(rec, today=2022)
    assert y["perYear"]["2000"] == 2 and y["perYear"]["2001"] == 0 and y["perYear"]["2022"] == 0
    assert y["before1900"] == 1 and y["from2010"] == 2 and y["after2019"] == 1 and y["total"] == 5


def test_species_without_group_or_gbif_match():
    taxa = pd.DataFrame({"taxaGroup": ["Insects", "", ""], "gbif": ["1", "", "7"], "group": ["insects", "other", "other"]})
    rec = pd.DataFrame({"taxon_idx": [0, 0, 1, 2, 2]})
    s = gaps.species_gaps(taxa, rec)
    assert (s["noTaxonomicGroup"], s["noGbifMatch"], s["inOtherGroup"], s["inOneRegionOnly"]) == (2, 1, 2, 1)


def test_raw_cleaning_counts():
    cols = ["taxonID", "locationID", "occurrenceStatus", "confidenceFirstRecordEvent", "firstRecordEvent",
            "bibliographicCitation", "datasetName"]
    rows = [("1", "1", "present", "high confidence", "1990", "X", ""), ("", "1", "present", "high confidence", "1990", "X", ""),
            ("2", "1", "absent", "high confidence", "1990", "X", ""), ("3", "1", "present", "low confidence", "1990", "X", ""),
            ("4", "1", "uncertain", "medium confidence", "1200", "Y", "D"), ("5", "1", "present", "high confidence", "n/a", "X", "")]
    r = gaps.raw_gaps(pd.DataFrame(rows, columns=cols))
    assert (r["rows"], r["noSpeciesOrPlace"], r["absent"], r["lowConfidence"], r["yearNotANumber"], r["rowsUsed"]) == (6, 1, 1, 1, 1, 2)
    assert (r["uncertainStatusKept"], r["notMarkedHighConfidence"], r["yearBefore1500"], r["sources"]) == (1, 1, 1, 2)


def test_thin_routes_counts_kept_routes_only():
    # 1 group, 3 places; kept routes (q > 0): 0->1 with 5 moves, 0->2 with 0, 1->2 with 2. Place 0 has no incoming route.
    q = np.zeros((1, 3, 3)); moved = np.zeros((1, 3, 3))
    q[0, 0, 1], q[0, 0, 2], q[0, 1, 2] = .3, .1, .2
    moved[0, 0, 1], moved[0, 1, 2] = 5, 2
    moved[0, 2, 0] = 9   # not kept (q == 0): must not count
    t = gaps.thin_routes(moved, q, 1990, 1990)
    assert t["routes"] == 3 and t["withNoMoves"] == 1 and t["under3Moves"] == 2
    assert t["placesNoIncomingRoute"] == 1
    assert t["placesNoRouteWithAMove"] == 1      # place 0; place 2 has a route with a move
    assert t["placesNoRouteWith3Moves"] == 2     # places 0 and 2


def test_report_is_generated_from_the_json():
    r = json.loads((ROOT / "results" / "gaps.json").read_text(encoding="utf-8"))
    assert (ROOT / "results" / "GAPS.md").read_text(encoding="utf-8") == gaps.render(r)
    assert r["records"]["places"]["fewerThan"]["10"] <= r["records"]["places"]["fewerThan"]["50"]
    assert len(r["routes"]) == 4 and all(t["under3Moves"] <= t["routes"] for t in r["routes"])
