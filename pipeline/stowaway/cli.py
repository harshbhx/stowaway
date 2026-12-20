"""stowaway verify | validate | build | evaluate | robustness | ablate | impact | beyond | forecasts | export | all | gbif | gbif-accepted | latitude-check | griis | score-live | gaps | spotcheck"""
from __future__ import annotations

import argparse
import json
import time

from . import config as C


def main() -> None:
    ap = argparse.ArgumentParser(prog="stowaway")
    ap.add_argument("step", choices=["verify", "validate", "build", "evaluate", "robustness", "ablate", "impact", "beyond", "forecasts", "export", "all", "gbif", "gbif-accepted", "latitude-check", "griis", "score-live", "gaps", "spotcheck"])
    ap.add_argument("--fetch", action="store_true", help="validate: download the official lists again into data/external/ first")
    ap.add_argument("--json", action="store_true", help="verify: print the results as one JSON object instead of the report")
    a = ap.parse_args()
    if a.step == "verify":   # committed files only: no download, no rebuild
        from .verify import main as verify
        verify(a.json)
    if a.step == "validate":  # exploratory, after the registered test: committed files only, unless --fetch
        if a.fetch:
            from .official import fetch
            fetch()
        from .validate import run as validate
        validate()
        return
    if a.step == "score-live":   # live GBIF signals for the sealed forecasts: committed files only, no raw download
        from .live import run as score_live
        score_live()
        return
    if a.step == "gbif-accepted":   # correction layer for synonym GBIF keys: store and raw data untouched, resumable from data/raw/gbif-accepted
        from .gbif_accepted import run as gbif_accepted
        gbif_accepted()
        return
    if a.step == "griis":   # GRIIS country checklists on GBIF as a second "already present" check: store untouched, resumable from data/raw/griis
        from .griis import run as griis
        griis()
        return
    from . import data
    t0 = time.time()
    d = data.load()
    print(f"loaded {len(d.records):,} first records, {len(d.taxa):,} species, {len(d.regions)} places "
          f"in {time.time() - t0:.1f}s")
    if a.step == "latitude-check":   # exploratory: GBIF counts at each place's latitudes; the only step of section D that uses the network
        from .latitude import run as latitude_check
        latitude_check(d)
        return
    if a.step == "gbif":   # present-day evidence and common names; resumable, about 40 minutes from scratch
        from . import gbif
        gbif.fetch(d)
        gbif.fetch_names(d)
        return
    if a.step in ("build", "all"):
        from .store import build_all
        t = time.time()
        rep = build_all(d)
        (C.DATA / "BUILD.json").write_text(json.dumps(rep, indent=2) + "\n", encoding="utf-8")
        print(f"stores written in {time.time() - t:.1f}s:", json.dumps(rep, indent=1))
    if a.step in ("evaluate", "all"):
        from .evaluate import run
        run(d)
    if a.step == "forecasts":
        from .forecasts import write as seal
        seal()
        return
    if a.step == "robustness":
        from .robustness import write
        write(d)
    if a.step == "ablate":   # exploratory, after the registered test
        from .ablate import write as ablate
        ablate(d)
    if a.step == "impact":   # exploratory: counts the registered test's hits
        from .impact import write as impact
        impact(d)
    if a.step == "beyond":   # exploratory: the registered grading, split by what the neighbour rule also picks
        from .beyond import write as beyond
        beyond(d)
    if a.step == "gaps":   # exploratory: what the data cannot tell
        from .gaps import write as gaps
        gaps(d)
    if a.step == "spotcheck":   # exploratory: 30 of the registered back-test's hits, traced to their FirstRecords rows
        from .spotcheck import write as spotcheck
        spotcheck(d)
    if a.step in ("export", "all"):
        from .export import run as export
        export()


if __name__ == "__main__":
    main()
