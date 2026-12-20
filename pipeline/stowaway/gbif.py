"""Outside evidence for Today's watch lists: does GBIF already hold occurrence records of a species in a country?

FirstRecords only lists species recorded as foreign arrivals. A species can be on a watch list and yet be
native to the place, or present but missing from FirstRecords. GBIF occurrence counts by country catch both.
Used for the 2023 ("Today") capsule only: the pre-registered back-test never sees this data.

Source: GBIF occurrence search API, facet=country (https://api.gbif.org/v1/occurrence/search).
Cache: data/gbif/occurrences_by_country.csv (gbifKey, iso2, records), data/gbif/checked.txt (every key
asked, including those with no records), data/gbif/FETCHED.json, data/gbif/common_names.csv.
"""
from __future__ import annotations

import csv
import json
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone

import numpy as np

from . import config as C
from . import model
from .data import Data

CACHE = C.DATA / "gbif" / "occurrences_by_country.csv"
META = C.DATA / "gbif" / "FETCHED.json"
API = "https://api.gbif.org/v1/occurrence/search?taxonKey={key}&limit=0&facet=country&facetLimit=300"
TOP_PER_LIST = 150
MIN_RECORDS = C.GBIF_MIN_RECORDS
CHECKED = C.DATA / "gbif" / "checked.txt"


def best_rank_today(d: Data) -> dict[int, int]:
    """Taxon index -> its best rank on any place's Today list (all species or one group), for ranks up to TOP_PER_LIST."""
    T = C.TODAY
    G = model.graph_score(d, model.learn_routes(d, T), T)
    P = model.present(d, T)
    g = d.group_idx
    best: dict[int, int] = {}
    everything = np.ones(d.Y.shape[0], dtype=bool)
    for b in range(d.Y.shape[1]):
        s = np.where(P[:, b], -1.0, G[:, b])
        for mask in [everything] + [g == k for k in range(len(C.GROUP_ORDER))]:
            idx = np.where(mask & (s > C.TIEBREAK * 300))[0]   # has at least one kept route
            for rank, t in enumerate(idx[np.argsort(-s[idx], kind="stable")][:TOP_PER_LIST], 1):
                if rank < best.get(int(t), 10**9):
                    best[int(t)] = rank
    return best


def candidates_today(d: Data) -> list[int]:
    """Taxon indices that appear in the top TOP_PER_LIST of any place's Today list, for any group filter."""
    return sorted(best_rank_today(d))


def _fetch(key: str) -> list[tuple[str, int]] | None:
    for attempt in range(6):
        try:
            req = urllib.request.Request(API.format(key=key), headers={"User-Agent": "stowaway-hackathon/0.2 (github.com/harshbhx/stowaway)"})
            with urllib.request.urlopen(req, timeout=40) as r:
                body = json.load(r)
            facets = body.get("facets") or []
            return [(c["name"], int(c["count"])) for c in (facets[0]["counts"] if facets else [])]
        except urllib.error.HTTPError as e:
            if e.code in (429, 503):       # GBIF asks us to slow down: wait, then ask again
                time.sleep(4 + 3 * attempt)
                continue
            if e.code == 404:
                return []
            time.sleep(2)
        except Exception:  # noqa: BLE001  network hiccup: back off and retry
            time.sleep(2 * (attempt + 1))
    return None   # still failing after six tries: leave it unchecked so the next run asks again


def fetch(d: Data, workers: int = 4) -> None:
    CACHE.parent.mkdir(parents=True, exist_ok=True)
    donefile = CHECKED
    done: set[str] = set(donefile.read_text(encoding="utf-8").split()) if donefile.exists() else set()
    if CACHE.exists():
        # A run that was stopped can leave rows for a species it never finished: keep finished species only.
        with open(CACHE, encoding="utf-8") as f:
            rows = [r for r in csv.reader(f)][1:]
        kept = [r for r in rows if len(r) == 3 and r[0] in done]
        if len(kept) != len(rows):
            with open(CACHE, "w", newline="", encoding="utf-8") as f:
                csv.writer(f).writerows([["gbifKey", "iso2", "records"], *kept])
    # ask about the species nearest the top of a list first, so a run that is cut short covers what matters most
    rank: dict[str, int] = {}
    for i, r in best_rank_today(d).items():
        k = d.taxa.gbif.iloc[i]
        if k and k not in done:
            rank[k] = min(r, rank.get(k, 10**9))
    keys = sorted(rank, key=lambda k: (rank[k], k))
    print(f"GBIF: {len(keys)} species to fetch ({len(done)} cached); {sum(r <= 60 for r in rank.values())} of them in a top 60", flush=True)
    new = not CACHE.exists()
    with open(CACHE, "a", newline="", encoding="utf-8") as f, open(donefile, "a", encoding="utf-8") as df, ThreadPoolExecutor(workers) as pool:
        w = csv.writer(f)
        if new:
            w.writerow(["gbifKey", "iso2", "records"])
        failed = 0
        for n, (key, rows) in enumerate(zip(keys, pool.map(_fetch, keys)), 1):
            if rows is None:
                failed += 1
                continue
            for iso2, count in rows:
                w.writerow([key, iso2, count])
            df.write(key + "\n")
            if n % 25 == 0:
                f.flush(); df.flush()
                print(f"  {n}/{len(keys)}", flush=True)
    write_meta(d)
    print(f"GBIF fetch complete ({failed} species could not be fetched; run again to retry)", flush=True)


def coverage(d: Data) -> dict[str, dict]:
    """How much of each rank band GBIF has been asked about: {"top20": {"species": n, "checked": m}, ...}."""
    asked = set(CHECKED.read_text(encoding="utf-8").split()) if CHECKED.exists() else set()
    rank: dict[str, int] = {}
    for i, r in best_rank_today(d).items():
        k = d.taxa.gbif.iloc[i]
        if k:
            rank[k] = min(r, rank.get(k, 10**9))
    return {f"top{cut}": {"species": sum(r <= cut for r in rank.values()),
                          "checked": sum(r <= cut and k in asked for k, r in rank.items())}
            for cut in (20, 40, 60, TOP_PER_LIST)}


def write_meta(d: Data) -> dict:
    """Record what the cache holds. Call after a fetch, complete or cut short."""
    asked = set(CHECKED.read_text(encoding="utf-8").split()) if CHECKED.exists() else set()
    meta = {
        "source": "GBIF occurrence search API, facet=country", "url": "https://api.gbif.org/v1/occurrence/search",
        "fetchedAt": datetime.now(timezone.utc).replace(microsecond=0).isoformat(),
        "species": len(asked), "minRecords": MIN_RECORDS, "topPerList": TOP_PER_LIST,
        "coverage": coverage(d),
        "citation": "GBIF.org, GBIF Occurrence Search (counts by country), accessed on the fetch date. https://www.gbif.org",
    }
    META.write_text(json.dumps(meta, indent=1) + "\n", encoding="utf-8")
    return meta


def sanitize() -> int:
    """Drop cached rows of species whose fetch never finished. Returns the number of rows kept."""
    asked = set(CHECKED.read_text(encoding="utf-8").split()) if CHECKED.exists() else set()
    with open(CACHE, encoding="utf-8") as f:
        rows = [r for r in csv.reader(f)][1:]
    kept = [r for r in rows if len(r) == 3 and r[0] in asked and r[2].isdigit()]
    with open(CACHE, "w", newline="", encoding="utf-8") as f:
        csv.writer(f).writerows([["gbifKey", "iso2", "records"], *kept])
    return len(kept)


def region_map(d: Data) -> dict[str, int]:
    """ISO country code -> Region.id of the place GBIF's country counts are attached to."""
    iso_count = d.regions.iso2.value_counts()
    out = {}
    for r in d.regions.itertuples():
        if not r.iso2:
            continue
        if iso_count[r.iso2] == 1 or C.COUNTRY_PROPER.get(r.iso2) == r.name:
            out[r.iso2] = int(r.id)
    return out


def checked_taxa(d: Data) -> list[int]:
    """Taxon.id of every species GBIF was asked about (so 'no records' can be told from 'not asked')."""
    if not CHECKED.exists():
        return []
    keys = set(CHECKED.read_text(encoding="utf-8").split())
    return [int(t.id) for t in d.taxa.itertuples() if t.gbif in keys]


def evidence_meta() -> dict:
    return json.loads(META.read_text(encoding="utf-8")) if META.exists() else {}


def load_presence(d: Data) -> list[dict]:
    """Rows {t: Taxon.id, r: Region.id, n: records}: GBIF holds n >= MIN_RECORDS records of t in r's country."""
    if not CACHE.exists():
        return []
    region_of = region_map(d)
    asked = set(CHECKED.read_text(encoding="utf-8").split()) if CHECKED.exists() else set()   # rows of an unfinished species are ignored
    taxa_of: dict[str, list[int]] = {}
    for t in d.taxa.itertuples():
        if t.gbif:
            taxa_of.setdefault(t.gbif, []).append(int(t.id))
    rows = []
    with open(CACHE, encoding="utf-8") as f:
        for row in csv.DictReader(f):
            if row["gbifKey"] not in asked or not (row["records"] or "").isdigit():
                continue
            n = int(row["records"])
            if n >= MIN_RECORDS and row["iso2"] in region_of:
                for tid in taxa_of.get(row["gbifKey"], []):
                    rows.append({"t": tid, "r": region_of[row["iso2"]], "n": n})
    return rows


# ---------------------------------------------------------------------------------------------- common names
NAMES = C.DATA / "gbif" / "common_names.csv"
NAMES_API = "https://api.gbif.org/v1/species/{key}/vernacularNames?limit=200"
TOP_PER_PAST_LIST = 60


def candidates_any_year(d: Data) -> list[int]:
    """Species that can show up on a watch list in the site: Today's candidates plus the top
    TOP_PER_PAST_LIST of every place, group filter and past capsule."""
    keep = np.zeros(d.Y.shape[0], dtype=bool)
    keep[candidates_today(d)] = True
    g = d.group_idx
    for T in C.CAPSULES:
        G = model.graph_score(d, model.learn_routes(d, T), T)
        P = model.present(d, T)
        for b in range(d.Y.shape[1]):
            s = np.where(P[:, b], -1.0, G[:, b])
            for mask in [np.ones_like(keep)] + [g == k for k in range(len(C.GROUP_ORDER))]:
                idx = np.where(mask & (s > C.TIEBREAK * 300))[0]
                keep[idx[np.argsort(-s[idx], kind="stable")][:TOP_PER_PAST_LIST]] = True
    return np.where(keep)[0].tolist()


def _pick_name(results: list[dict]) -> str:
    """The English name most sources agree on. Skips lists ('a, b'), alternatives ('a/b') and bracketed notes."""
    votes: dict[str, int] = {}
    shown: dict[str, str] = {}
    for r in results:
        if r.get("language") != "eng":
            continue
        name = " ".join((r.get("vernacularName") or "").split())
        if not name or any(ch in name for ch in ",/;()[]") or len(name) > 40 or not name.isascii():
            continue
        k = name.lower()
        votes[k] = votes.get(k, 0) + 1
        shown.setdefault(k, name)
    if not votes:
        return ""
    best = sorted(votes, key=lambda k: (-votes[k], len(k), k))[0]
    return best[0].upper() + best[1:]


def _fetch_name(key: str) -> str:
    for attempt in range(6):
        try:
            req = urllib.request.Request(NAMES_API.format(key=key), headers={"User-Agent": "stowaway-hackathon/0.2 (github.com/harshbhx/stowaway)"})
            with urllib.request.urlopen(req, timeout=40) as r:
                return _pick_name(json.load(r).get("results") or [])
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return ""
            time.sleep(5 * (attempt + 1) if e.code in (429, 503) else 2)
        except Exception:  # noqa: BLE001
            time.sleep(2 * (attempt + 1))
    raise RuntimeError(f"GBIF names fetch failed for {key}")


def fetch_names(d: Data, workers: int = 6) -> None:
    NAMES.parent.mkdir(parents=True, exist_ok=True)
    done: set[str] = set()
    if NAMES.exists():
        with open(NAMES, encoding="utf-8") as f:
            done = {row["gbifKey"] for row in csv.DictReader(f)}
    keys = sorted({d.taxa.gbif.iloc[i] for i in candidates_any_year(d)} - {""} - done)
    print(f"GBIF names: {len(keys)} species to fetch ({len(done)} cached)", flush=True)
    new = not NAMES.exists()
    with open(NAMES, "a", newline="", encoding="utf-8") as f, ThreadPoolExecutor(workers) as pool:
        w = csv.writer(f)
        if new:
            w.writerow(["gbifKey", "common"])
        for n, (key, name) in enumerate(zip(keys, pool.map(_fetch_name, keys)), 1):
            w.writerow([key, name])
            if n % 250 == 0:
                f.flush()
                print(f"  {n}/{len(keys)}", flush=True)
    print("GBIF names fetch complete", flush=True)


# Hand-checked names for species the site and docs show first, where GBIF's most-voted name is odd or missing.
NAME_OVERRIDES = {
    "Aedes albopictus": "Asian tiger mosquito", "Harmonia axyridis": "Harlequin ladybird",
    "Cameraria ohridella": "Horse-chestnut leaf miner", "Diabrotica virgifera virgifera": "Western corn rootworm",
    "Bemisia tabaci": "Silverleaf whitefly", "Phthorimaea absoluta": "Tomato leafminer",
    "Columba livia": "Rock dove", "Passer domesticus": "House sparrow", "Psittacula krameri": "Rose-ringed parakeet",
    "Halyomorpha halys": "Brown marmorated stink bug", "Vespa velutina": "Asian hornet",
    "Parthenium hysterophorus": "Parthenium weed", "Phenacoccus solenopsis": "Cotton mealybug",
}


def load_names(d: Data) -> dict[int, str]:
    """Taxon.id -> English common name, where GBIF has one."""
    if not NAMES.exists():
        return {}
    over = {int(t.id): NAME_OVERRIDES[t.name] for t in d.taxa.itertuples() if t.name in NAME_OVERRIDES}
    by_key = {}
    with open(NAMES, encoding="utf-8") as f:
        for row in csv.DictReader(f):
            if row["common"]:
                by_key[row["gbifKey"]] = row["common"]
    return {int(t.id): by_key[t.gbif] for t in d.taxa.itertuples() if t.gbif in by_key} | over
