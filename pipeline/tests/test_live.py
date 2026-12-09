"""stowaway score-live: counting, the signal rule and the territory flag, on recorded GBIF responses (no network)."""
import hashlib
import json
import urllib.parse
from pathlib import Path

from stowaway import config as C, forecasts, live, verify

FIX = json.loads((Path(__file__).parent / "fixtures" / "live_gbif.json").read_text())


def served(url: str) -> dict:
    q = urllib.parse.parse_qs(urllib.parse.urlparse(url).query)
    want = {"country": q["country"], "taxonKey": sorted(q["taxonKey"], key=int), "year": q["year"], "limit": q["limit"]}
    for r in FIX["recorded"]:
        if r["params"] == want:
            return r["response"]
    raise AssertionError(f"no recorded response for {want}")


def client():
    return live.Client(fetch=served, delay=0, sleep=lambda s: None)


def inputs():
    s = FIX["scenario"]
    taxa = {int(k): v for k, v in s["taxa"].items()}
    regions = {int(k): v for k, v in s["regions"].items()}
    return s["forecast"], taxa, regions


def test_counts_per_species_in_one_call_per_chunk():
    c = client()
    s = FIX["scenario"]["check"]
    got, bad = live.species_counts(c, s["country"], s["keys"], "2024,*")
    assert bad == 0 and got == {int(k): v for k, v in s["after"].items()} and c.requests == 1


def test_signal_rule_new_after_2024_and_none_before():
    doc, taxa, regions = inputs()
    res = live.score(doc, taxa, regions, client())
    exp = FIX["scenario"]["expect"]
    assert [(r["taxon"], r["place"]) for r in res["signals"]] == [tuple(x) for x in exp["signals"]]
    assert [(r["taxon"], r["place"]) for r in res["alreadyPresent"]] == [tuple(x) for x in exp["present"]]
    for r in res["signals"]:
        assert r["recordsBefore2024"] == 0 and r["recordsSince2024"] >= 1
        assert r["firstDate"] and r["firstDate"] >= "2024-01-01"
        assert r["gbifSearch"].startswith("https://www.gbif.org/occurrence/search?taxon_key=")
    for r in res["alreadyPresent"]:
        assert r["recordsBefore2024"] > 0 and r["recordsSince2024"] > 0


def test_territories_sharing_a_country_code_are_flagged_and_counted_apart():
    doc, taxa, regions = inputs()
    res = live.score(doc, taxa, regions, client())
    flags = {r["place"]: r["sharedCountry"] for r in res["signals"] + res["alreadyPresent"]}
    assert flags == {int(k): v for k, v in FIX["scenario"]["expect"]["shared"].items()}
    h = live.summarise(res)
    assert h["signals"] == sum(not r["sharedCountry"] for r in res["signals"])
    assert h["signalsSharedCountry"] == sum(r["sharedCountry"] for r in res["signals"]) >= 1


def test_too_many_failures_stop_the_run():
    import pytest

    def boom(url):
        raise OSError("down")
    doc, taxa, regions = inputs()
    c = live.Client(fetch=boom, delay=0, sleep=lambda s: None)
    with pytest.raises(live.TooManyErrors):
        live.score(doc, taxa, regions, c)


def test_call_cap_is_hard():
    import pytest
    c = live.Client(fetch=served, delay=0, max_calls=0, sleep=lambda s: None)
    with pytest.raises(live.TooManyErrors):
        c.get({"country": "XX"})


def test_history_keeps_one_row_per_day():
    res = {"picksChecked": 3, "signals": [], "alreadyPresent": [], "noCountry": 0, "noGbifKey": 0, "picksNotScored": 0, "countries": 1}
    from datetime import datetime, timezone
    c = client()
    prev = {"history": [{"date": "2026-12-08", "signals": 1}, {"date": "2026-12-09", "signals": 5}]}
    out = live.build(res, c, datetime(2026, 12, 9, tzinfo=timezone.utc), 1.0, prev)
    assert [h["date"] for h in out["history"]] == ["2026-12-08", "2026-12-09"] and out["history"][-1]["signals"] == 0


def test_sealed_forecast_and_its_hash_are_untouched():
    before = forecasts.OUT.read_bytes()
    doc, taxa, regions = inputs()
    live.score(doc, taxa, regions, client())
    assert forecasts.OUT.read_bytes() == before
    sha = hashlib.sha256(before).hexdigest()
    assert sha == verify.FORECAST_SHA and sha in forecasts.NOTE.read_text()
    assert live.OUT_JSON.parent == C.RESULTS and "forecasts-2023" not in str(live.OUT_JSON)
