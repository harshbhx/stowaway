"""A simple climate proxy for the back-test picks: was the species recorded at the place's latitudes before the cutoff?

Exploratory and post-hoc (section D of results/BEYOND.md). The model has no climate input. An invasion ecologist
said two of Austria's top insect picks are invading the Mediterranean next door but Austria's climate does not suit
them. The proxy tested here is deliberately crude and explainable:

    Has GBIF a georeferenced occurrence of the species, dated up to the forecast's cutoff year, anywhere within the
    band of latitudes the place spans (padded by MARGIN degrees), in either hemisphere?

Settings fixed before any outcome was looked at: MARGIN = 2 degrees, MIN_RECORDS = 5 occurrences.

Two parts, kept apart so the analysis never touches the network:
  * `fetch` (the CLI step `stowaway latitude-check`) asks GBIF and writes results/latitude-check.json. Resumable:
    answers already in the file are not asked again.
  * `Check` reads that file. beyond.py section D uses only this.

Place bands come from the Natural Earth polygon the pipeline already matched each place to (data._place), as the
minimum and maximum latitude of the whole polygon. The 16 places Natural Earth has no polygon for have only an
approximate centroid, so their band is the centroid plus and minus the margin. Taxa are looked up by their ACCEPTED
GBIF key: results/gbif-accepted.json where it has the species, and the GBIF species API for the rest.
"""
from __future__ import annotations

import json
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone

import numpy as np

from . import config as C
from . import data as D
from . import gbif_accepted, model

OUT = C.RESULTS / "latitude-check.json"
MARGIN = 2.0          # degrees of latitude added to each side of a place's band
MIN_RECORDS = 5       # occurrences needed in the band to count the species as "recorded at these latitudes"
FIRST_YEAR = 1500     # GBIF year range starts here (records with no year drop out)
WORKERS = 8
UA = {"User-Agent": "stowaway-analysis"}
OCC = ("https://api.gbif.org/v1/occurrence/search?taxonKey={key}&hasCoordinate=true&hasGeospatialIssue=false"
       "&year={first},{year}&decimalLatitude={a},{b}&decimalLatitude=-{b},-{a}&limit=0")
SPECIES = "https://api.gbif.org/v1/species/{key}"
LAYERS = ("ne_10m_admin_0_map_subunits", "ne_50m_admin_0_map_units", "ne_50m_admin_0_countries")
# data._place matched a few countries to one small piece of them (France to French Guiana, Spain to Ceuta, the UK to
# Northern Ireland, New Zealand to its subantarctic islands) and left out Tasmania, Sicily and Sardinia. Those dots are only
# drawn on a map; a band must not inherit them, so for these places the band is the union of the named mainland pieces
# of the same Natural Earth layer (ne_10m_admin_0_map_subunits, property NAME).
PLACE_PARTS = {
    "Australia": ("Australia", "Tasmania"),
    "France": ("France", "Corsica"),
    "Italy": ("Italy", "Sicily", "Sardinia"),
    "New Zealand": ("North I.", "South I."),
    "Spain": ("Spain", "Balearic Is."),
    "United Kingdom": ("England", "Wales", "Scotland", "N. Ireland"),
}
NAME_KEYS = ("NAME", "NAME_LONG", "ADMIN", "GEOUNIT", "SUBUNIT", "NAME_EN", "FORMAL_EN", "BRK_NAME", "NAME_SORT")


def _lat_range(geom: dict) -> tuple[float, float]:
    lats: list[float] = []

    def walk(c):
        if isinstance(c[0], (int, float)):
            lats.append(float(c[1]))
        else:
            for x in c:
                walk(x)

    walk(geom["coordinates"])
    return min(lats), max(lats)


def place_ranges(d: D.Data) -> dict[int, tuple[float, float, str]]:
    """Region index -> (min latitude, max latitude, source), unpadded. Mirrors data._place's matching."""
    files = D.fetch()
    idx: dict[str, tuple] = {}
    by_name: dict[str, tuple[float, float]] = {}
    for layer in LAYERS:
        for ft in json.loads(files[layer].read_text())["features"]:
            p, rng = ft["properties"], None
            if layer == LAYERS[0]:
                by_name[p["NAME"]] = _lat_range(ft["geometry"])
            for k in NAME_KEYS:
                v = p.get(k)
                if v:
                    rng = rng or _lat_range(ft["geometry"])
                    idx.setdefault(D._norm(v), (rng, layer))
    out = {}
    for i, (name, lat) in enumerate(zip(d.regions.name, d.regions.lat)):
        if name in PLACE_PARTS:
            parts = [by_name[n] for n in PLACE_PARTS[name]]
            out[i] = (min(a for a, _ in parts), max(b for _, b in parts), "ne_10m_admin_0_map_subunits: " + " + ".join(PLACE_PARTS[name]))
        elif name in D.MANUAL_PLACES:
            out[i] = (D.MANUAL_PLACES[name][0], D.MANUAL_PLACES[name][0], "manual centroid")
        elif D._norm(name) in idx:
            (lo, hi), layer = idx[D._norm(name)]
            out[i] = (lo, hi, layer)
    return out


def abs_band(lo: float, hi: float, margin: float = MARGIN) -> tuple[float, float]:
    """The place's latitudes, padded, as a band of absolute latitude: both hemispheres are counted alike."""
    lo, hi = max(-90.0, lo - margin), min(90.0, hi + margin)
    if lo <= 0 <= hi:
        return 0.0, round(max(-lo, hi), 1)
    a, b = sorted((abs(lo), abs(hi)))
    return round(a, 1), round(b, 1)


def qkey(key: str, year: int, band: tuple[float, float]) -> str:
    return f"{key}|{year}|{band[0]}|{band[1]}"


def top_picks(d: D.Data, frames: dict) -> list[tuple[int, int, int, bool]]:
    """Every (cutoff year, place index, taxon index, later recorded) in the graph's top 100 per place, as section C."""
    out = []
    for T, f in frames.items():
        G = model.graph_score(d, model.learn_routes(d, T), T)
        for b, idx, y in zip(f.places, f.idx, f.y):
            for pos in np.argsort(-G[idx, b], kind="stable")[:100]:
                out.append((T, int(b), int(idx[pos]), bool(y[pos])))
    return out


def live_austria(d: D.Data) -> list[tuple[int, int, int]]:
    """(rank, region index, taxon index) for Austria's live (2023) insect list in the precomputed answers."""
    ri = int(np.where(d.regions.name == "Austria")[0][0])
    pre = json.loads((C.ROOT / "apps/web/public/precomputed" / f"{int(d.regions.id[ri])}.json").read_text(encoding="utf-8"))
    tix = {int(t): i for i, t in enumerate(d.taxa.id)}
    return [(n + 1, ri, tix[int(r[0])]) for n, r in enumerate(pre["lists"]["2023 insects"]["rows"])]


def _get(url: str) -> dict | None:
    for attempt in range(7):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return {}
            time.sleep(min(60, 3 * 2 ** attempt) if e.code == 429 or e.code >= 500 else 2)
        except Exception:  # noqa: BLE001  network hiccup: back off and retry
            time.sleep(2 * (attempt + 1))
    return None


class Check:
    """The committed cache, read only."""

    def __init__(self, doc: dict | None = None):
        self.doc = doc or json.loads(OUT.read_text(encoding="utf-8"))
        self.margin, self.min_records = self.doc["margin"], self.doc["minRecords"]

    def accepted(self, d: D.Data, t: int) -> str | None:
        stored = d.taxa.gbif.iloc[t]
        if not stored:
            return None
        return self.doc["accepted"].get(stored, stored)

    def count(self, d: D.Data, t: int, year: int, band: tuple[float, float]) -> int | None:
        """Occurrences in the band up to the year; None when the species has no GBIF key. Raises if not cached."""
        key = self.accepted(d, t)
        if key is None:
            return None
        try:
            return self.doc["counts"][qkey(key, year, band)]
        except KeyError:
            raise SystemExit(f"latitude-check.json has no answer for {qkey(key, year, band)}; run `stowaway latitude-check`") from None

    def flag(self, d: D.Data, t: int, year: int, band: tuple[float, float]) -> str:
        n = self.count(d, t, year, band)
        return "no key" if n is None else ("recorded" if n >= self.min_records else "not recorded")


def fetch(d: D.Data, frames: dict, workers: int = WORKERS) -> dict:
    """Ask GBIF for every pick (and Austria's live list) not yet in the cache; write the cache."""
    doc = json.loads(OUT.read_text(encoding="utf-8")) if OUT.exists() else {"accepted": {}, "counts": {}}
    ranges = place_ranges(d)
    picks = [(T, b, t) for T, b, t, _ in top_picks(d, frames)] + [(2023, b, t) for _, b, t in live_austria(d)]
    remap = gbif_accepted.load()["remapped"]
    # 1. accepted keys: results/gbif-accepted.json first, then the species API for the stored keys it does not cover
    stored = {}
    for _, _, t in picks:
        k = d.taxa.gbif.iloc[t]
        if k:
            stored[k] = remap.get(str(int(d.taxa.id[t])), [k, k])[1]
    todo = sorted(k for k, a in stored.items() if a == k and k not in doc["accepted"])
    print(f"latitude-check: {len(stored)} species keys, {len(todo)} to resolve", flush=True)
    with ThreadPoolExecutor(workers) as pool:
        for k, (a, status) in zip(todo, pool.map(lambda k: gbif_accepted.resolve_key(k, lambda x: _get(SPECIES.format(key=x))), todo)):
            if status != "error":
                doc["accepted"][k] = a
    for k, a in stored.items():
        if a != k:
            doc["accepted"][k] = a
    # 2. occurrence counts, one per (accepted key, cutoff year, band)
    want = {}
    for T, b, t in picks:
        k = d.taxa.gbif.iloc[t]
        if k and k in doc["accepted"]:
            band = abs_band(ranges[b][0], ranges[b][1])
            want[qkey(doc["accepted"][k], T, band)] = (doc["accepted"][k], T, band)
    todo = [q for q in sorted(want) if q not in doc["counts"]]
    print(f"latitude-check: {len(want)} occurrence counts wanted, {len(todo)} to ask", flush=True)

    def ask(q):
        key, T, (a, b) = want[q]
        body = _get(OCC.format(key=key, first=FIRST_YEAR, year=T, a=a, b=b))
        return None if body is None or "count" not in body else int(body["count"])

    failed = 0
    with ThreadPoolExecutor(workers) as pool:
        for n, (q, c) in enumerate(zip(todo, pool.map(ask, todo)), 1):
            if c is None:
                failed += 1
            else:
                doc["counts"][q] = c
            if n % 500 == 0:
                print(f"  {n}/{len(todo)}", flush=True)
    doc.update({
        "what": "GBIF occurrences with coordinates, up to a cutoff year, inside a place's band of absolute latitude: a climate proxy for the back-test picks",
        "date": datetime.now(timezone.utc).date().isoformat(),
        "source": "GBIF occurrence search API (count) and species API (acceptedKey), https://api.gbif.org/v1",
        "margin": MARGIN, "minRecords": MIN_RECORDS, "firstYear": FIRST_YEAR,
        "query": OCC.replace("{first}", str(FIRST_YEAR)),
        "note": "counts: 'acceptedKey|cutoffYear|a|b' -> occurrences with year in 1500..cutoffYear and absolute latitude in a..b (either hemisphere). "
                "accepted: stored GBIF key -> accepted key (results/gbif-accepted.json, else the species API). Records with no year are not counted.",
        "bands": {str(int(d.regions.id[b])): {"name": d.regions.name[b], "min": ranges[b][0], "max": ranges[b][1], "source": ranges[b][2],
                                             "abs": list(abs_band(ranges[b][0], ranges[b][1]))} for b in sorted({b for _, b, _ in picks})},
        "failed": failed,
    })
    doc["accepted"] = dict(sorted(doc["accepted"].items()))
    doc["counts"] = dict(sorted(doc["counts"].items()))
    OUT.write_text(json.dumps(doc, separators=(",", ":"), ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"latitude-check: {len(doc['counts'])} counts cached, {failed} failed" + ("; run again to retry" if failed else ""), flush=True)
    return doc


def run(d: D.Data) -> dict:
    from .beyond import YEARS
    from .robustness import Frame
    return fetch(d, {T: Frame(d, T) for T in YEARS})
