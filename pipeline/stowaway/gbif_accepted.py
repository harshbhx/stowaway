"""Correction layer for the "already recorded in this country, per GBIF" check.

The GBIF key stored per species (Taxon.gbif, from FirstRecords) is sometimes a synonym's key, and GBIF's occurrence
count under a synonym key is near zero (Quercus rubra is stored as "Quercus borealis": 0 records in Belgium under
that key, 39,017 under the accepted key). data/stowaway.rl, data/BUILD.json, the capsules and the sealed forecasts
are hashed and registered, so they are NOT touched. This module reads the store and the GBIF cache, resolves every
checked species' key to its accepted key, asks GBIF for the country counts of the keys that changed, and writes a
small committed file, results/gbif-accepted.json, that the site, the agent tools and the export apply on top of
SEEN_IN. Pairs where the stored-key count was below the threshold and the accepted-key count reaches it are set aside.

Raw responses are cached under data/raw/gbif-accepted/ (gitignored): a re-run needs no network.
"""
from __future__ import annotations

import csv
import json
import time
import urllib.error
import urllib.request
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from typing import Callable

import relate

from . import config as C
from .gbif import API as FACET_API, CACHE as COUNTS, CHECKED, MIN_RECORDS

SPECIES_API = "https://api.gbif.org/v1/species/{key}"
RAW = C.RAW / "gbif-accepted"
OUT = C.RESULTS / "gbif-accepted.json"
UA = {"User-Agent": "stowaway-hackathon/0.2 (github.com/harshbhx/stowaway)"}
SYNONYM_FREE = {"ACCEPTED", "DOUBTFUL"}   # keep the stored key for these

Fetch = Callable[[str], "dict | None"]   # key -> parsed JSON, {} when GBIF has no such key, None when the network failed


def _get(url: str) -> dict | None:
    """Same politeness as gbif.py: back off on 429/503, retry six times; None when it still fails."""
    for attempt in range(6):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=40) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            if e.code in (429, 503):
                time.sleep(4 + 3 * attempt)
                continue
            if e.code == 404:
                return {}
            time.sleep(2)
        except Exception:  # noqa: BLE001  network hiccup: back off and retry
            time.sleep(2 * (attempt + 1))
    return None


def _cached(kind: str, key: str, url: str, get: Callable[[str], dict | None] = _get) -> dict | None:
    """Raw GBIF response for a key, from data/raw/gbif-accepted/<kind>/<key>.json when it is there."""
    path = RAW / kind / f"{key}.json"
    if path.exists():
        try:
            return json.loads(path.read_text(encoding="utf-8"))
        except ValueError:   # a run cut short in mid-write: ask again
            pass
    body = get(url.format(key=key))
    if body is not None:
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(body, separators=(",", ":")), encoding="utf-8")
    return body


def resolve_key(stored: str, fetch: Fetch) -> tuple[str, str]:
    """(accepted key, status) for a stored GBIF key. Status: 'accepted' (key kept), 'synonym' (key replaced),
    'unknown' (GBIF has no such key: key kept) or 'error' (network failure: key kept, reported)."""
    body = fetch(stored)
    if body is None:
        return stored, "error"
    if not body:
        return stored, "unknown"
    status = str(body.get("taxonomicStatus") or "").upper()
    accepted = body.get("acceptedKey")
    if status not in SYNONYM_FREE and accepted and str(accepted) != stored:
        return str(accepted), "synonym"
    return stored, "accepted"


def moved_pairs(stored_counts: dict[str, int], accepted_counts: dict[str, int], min_records: int = MIN_RECORDS) -> dict[str, int]:
    """iso2 -> accepted-key count, for countries where the stored key had fewer than min_records and the accepted key has that many."""
    return {iso: n for iso, n in accepted_counts.items() if n >= min_records and stored_counts.get(iso, 0) < min_records}


def build_correction(taxa: list[dict], stored_counts: dict[str, dict[str, int]], region_of: dict[str, int],
                     resolve: Fetch, facet: Callable[[str], list[tuple[str, int]] | None],
                     date: str, workers: int = 4) -> tuple[dict, dict]:
    """taxa: [{id, gbif}] for every checked species. Returns (correction document, report with the failures)."""
    keys = sorted({t["gbif"] for t in taxa})
    with ThreadPoolExecutor(workers) as pool:
        resolved = dict(zip(keys, pool.map(lambda k: resolve_key(k, resolve), keys)))
    remapped = {t["id"]: (t["gbif"], resolved[t["gbif"]][0]) for t in taxa if resolved[t["gbif"]][1] == "synonym"}
    new_keys = sorted({a for _, a in remapped.values()})
    with ThreadPoolExecutor(workers) as pool:
        facets = dict(zip(new_keys, pool.map(facet, new_keys)))
    set_aside: dict[int, list[tuple[int, int]]] = {}
    moved_taxa = set()
    for tid, (stored, accepted) in remapped.items():
        rows = facets.get(accepted)
        if rows is None:
            continue
        for iso, n in moved_pairs(stored_counts.get(stored, {}), dict(rows)).items():
            if iso in region_of:
                set_aside.setdefault(region_of[iso], []).append((tid, n))
                moved_taxa.add(tid)
    errors = Counter(s for _, s in resolved.values())
    report = {"unresolvedKeys": sorted(k for k, (_, s) in resolved.items() if s == "error"),
              "unknownKeys": sorted(k for k, (_, s) in resolved.items() if s == "unknown"),
              "factsFailed": sorted(k for k, v in facets.items() if v is None)}
    doc = {
        "what": "Correction to the GBIF 'already recorded in this country' check: stored keys that were synonyms, resolved to the accepted key",
        "date": date,
        "source": "GBIF species API (acceptedKey) and GBIF occurrence search API, facet=country, https://api.gbif.org/v1",
        "minRecords": MIN_RECORDS,
        "counts": {
            "taxaChecked": len(taxa), "keysChecked": len(keys), "keysUnresolved": errors["error"],
            "taxaWithSynonymKey": len(remapped), "pairsMoved": sum(len(v) for v in set_aside.values()),
            "taxaWithMoves": len(moved_taxa),
        },
        "note": "remapped: taxon id -> [stored key, accepted key]. setAside: place (Region) id -> taxon ids the corrected check sets aside "
                "(stored-key count below minRecords, accepted-key count at or above it); records: the same order, the accepted-key count.",
        "remapped": {str(t): list(v) for t, v in sorted(remapped.items())},
        "setAside": {str(p): sorted(t for t, _ in v) for p, v in sorted(set_aside.items())},
        "records": {str(p): [n for _, n in sorted(v)] for p, v in sorted(set_aside.items())},
    }
    return doc, report


# ---------------------------------------------------------------------------------------------- inputs
def read_store() -> tuple[list[dict], dict[str, int]]:
    """Checked species [{id, gbif}] and ISO2 -> Region.id for the places GBIF's country counts attach to (read-only)."""
    conn = relate.connect(str(C.DATA / "stowaway.rl"), read_only=True)
    try:
        taxa = [{"id": int(r["id"]), "gbif": r["gbif"]} for r in conn.execute(
            "MATCH (t:Taxon) WHERE coalesce(t.gbifChecked, false) AND t.gbif IS NOT NULL AND t.gbif <> '' RETURN t.id AS id, t.gbif AS gbif ORDER BY id").fetchall()]
        regions = conn.execute("MATCH (r:Region) RETURN r.id AS id, r.name AS name, r.iso2 AS iso2, r.gbifScope IS NOT NULL AS scoped ORDER BY id").fetchall()
    finally:
        conn.close()
    iso_count = Counter(r["iso2"] for r in regions if r["iso2"])
    region_of = {r["iso2"]: int(r["id"]) for r in regions
                 if r["iso2"] and (iso_count[r["iso2"]] == 1 or C.COUNTRY_PROPER.get(r["iso2"]) == r["name"])}
    scoped = {int(r["id"]) for r in regions if r["scoped"]}
    return taxa, {iso: rid for iso, rid in region_of.items() if rid in scoped}


def read_counts() -> dict[str, dict[str, int]]:
    """GBIF key -> iso2 -> records, from the cache the store was built from (finished keys only)."""
    asked = set(CHECKED.read_text(encoding="utf-8").split())
    out: dict[str, dict[str, int]] = {}
    with open(COUNTS, encoding="utf-8") as f:
        for row in csv.DictReader(f):
            if row["gbifKey"] in asked and (row["records"] or "").isdigit():
                out.setdefault(row["gbifKey"], {})[row["iso2"]] = int(row["records"])
    return out


def _facet(key: str) -> list[tuple[str, int]] | None:
    body = _cached("facets", key, FACET_API)
    if body is None:
        return None
    facets = body.get("facets") or []
    return [(c["name"], int(c["count"])) for c in (facets[0]["counts"] if facets else [])]


def run(workers: int = 4) -> dict:
    taxa, region_of = read_store()
    print(f"gbif-accepted: {len(taxa)} checked species, resolving {len({t['gbif'] for t in taxa})} keys", flush=True)
    doc, report = build_correction(taxa, read_counts(), region_of, lambda k: _cached("species", k, SPECIES_API), _facet,
                                   datetime.now(timezone.utc).date().isoformat(), workers)
    if report["unresolvedKeys"] or report["factsFailed"]:
        print(f"  NOT RESOLVED (network): {len(report['unresolvedKeys'])} keys, {len(report['factsFailed'])} facet fetches; "
              "their stored keys were kept. Run again to retry.", flush=True)
    if report["unknownKeys"]:
        print(f"  {len(report['unknownKeys'])} keys unknown to GBIF (404), kept", flush=True)
    if report["unresolvedKeys"] or report["factsFailed"]:
        doc["counts"]["factsFailed"] = len(report["factsFailed"])
    OUT.write_text(json.dumps(doc, separators=(",", ":"), ensure_ascii=False) + "\n", encoding="utf-8")
    print("  " + json.dumps(doc["counts"]), flush=True)
    return doc


def load() -> dict:
    """The committed correction file, or an empty one."""
    return json.loads(OUT.read_text(encoding="utf-8")) if OUT.exists() else {"setAside": {}, "records": {}, "remapped": {}}


def pairs(doc: dict | None = None) -> list[tuple[int, int, int]]:
    """(taxon id, region id, accepted-key count) for every pair the correction sets aside."""
    doc = doc or load()
    return [(t, int(p), n) for p, ids in doc["setAside"].items() for t, n in zip(ids, doc["records"][p])]
