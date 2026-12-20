"""Download, check and clean the FirstRecords data, and place every location on the map."""
from __future__ import annotations

import csv
import hashlib
import json
import time
import unicodedata
import urllib.error
import urllib.request
from dataclasses import dataclass
from pathlib import Path

import numpy as np
import pandas as pd

from . import config as C

# 16 places Natural Earth has no polygon for. Coordinates are approximate centroids,
# used only to draw a dot on the map, never in the model.
MANUAL_PLACES = {
    "Aegean": (38.5, 25.5, "GR"),
    "Amsterdam Island": (-37.83, 77.55, "TF"),
    "Antipodes Island": (-49.68, 178.78, "NZ"),
    "Bonaire": (12.15, -68.27, "BQ"),
    "Chagos Archipelago": (-6.3, 71.8, "IO"),
    "Crete": (35.24, 24.9, "GR"),
    "Crozet Islands": (-46.4, 51.8, "TF"),
    "Galapagos": (-0.7, -90.4, "EC"),
    "Heard Island and McDonald Island": (-53.1, 73.5, "HM"),
    "Kerguelen Islands": (-49.35, 69.5, "TF"),
    "Lord Howe Islands": (-31.55, 159.08, "AU"),
    "Rodriguez Island": (-19.7, 63.42, "MU"),
    "Socotra Island": (12.47, 53.87, "YE"),
    "Svalbard and Jan Mayen": (78.2, 16.0, "SJ"),
    "Virgin Islands (British)": (18.43, -64.62, "VG"),
    "Zanzibar Island": (-6.13, 39.31, "TZ"),
}


# Natural Earth leaves these without a usable ISO code (or with a neighbour's).
ISO_FIX = {"France": "FR", "South Korea": "KR", "North Korea": "KP", "Syria": "SY",
           "United States Minor Outlying Islands": "UM"}


def _md5(path: Path) -> str:
    h = hashlib.md5()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def _download(url: str, dst: Path, tries: int = 6) -> None:
    """Download to a temporary file and move it into place. Zenodo answers 500 now and then, so try again."""
    tmp = dst.with_suffix(dst.suffix + ".tmp")
    for attempt in range(1, tries + 1):
        try:
            urllib.request.urlretrieve(url, tmp)
            tmp.replace(dst)
            return
        except (urllib.error.URLError, TimeoutError, ConnectionError) as err:
            if attempt == tries:
                raise
            wait = 2 ** attempt
            print(f"  {err}; trying again in {wait} s ({attempt}/{tries - 1})")
            time.sleep(wait)


def fetch() -> dict[str, Path]:
    """Download the three FirstRecords tables and the Natural Earth layers, checking checksums."""
    C.RAW.mkdir(parents=True, exist_ok=True)
    out = {}
    for key, (name, md5) in C.SOURCE_FILES.items():
        dst = C.RAW / name
        if not dst.exists() or _md5(dst) != md5:
            url = f"https://zenodo.org/api/records/{C.ZENODO_RECORD}/files/{name}/content"
            print(f"downloading {name}")
            _download(url, dst)
        got = _md5(dst)
        if got != md5:
            raise SystemExit(f"checksum mismatch for {name}: {got} != {md5}")
        out[key] = dst
    for layer in ("ne_10m_admin_0_map_subunits", "ne_50m_admin_0_map_units", "ne_50m_admin_0_countries",
                  "ne_110m_land"):
        dst = C.RAW / f"{layer}.geojson"
        if not dst.exists():
            print(f"downloading {layer}")
            _download(C.NATURAL_EARTH.format(name=layer), dst)
        out[layer] = dst
    return out


def _norm(s: str) -> str:
    return (unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode()
            .lower().replace("&", "and").strip())


@dataclass
class Data:
    """The cleaned dataset as dense arrays.

    Y[t, r] is the first year taxon t was recorded in region r, or +inf if never.
    """
    Y: np.ndarray
    taxa: pd.DataFrame      # one row per taxon index: id, name, group, kingdom, class, order, family
    regions: pd.DataFrame   # one row per region index: id, name, subregion, continent, lat, lon, iso2, coordSource
    records: pd.DataFrame   # taxon_idx, region_idx, year, confidence

    @property
    def group_idx(self) -> np.ndarray:
        return self.taxa.group.map({g: i for i, g in enumerate(C.GROUP_ORDER)}).to_numpy()

    @property
    def subregion_idx(self) -> np.ndarray:
        subs = sorted(self.regions.subregion.unique())
        return self.regions.subregion.map({s: i for i, s in enumerate(subs)}).to_numpy()


def load() -> Data:
    files = fetch()
    fr = pd.read_csv(files["records"], sep=";", dtype=str, keep_default_na=False,
                     encoding="utf-8", encoding_errors="replace")
    loc = pd.read_csv(files["locations"], dtype=str, keep_default_na=False).drop_duplicates("locationID")
    tax = pd.read_csv(files["taxonomy"], dtype=str, keep_default_na=False, low_memory=False).drop_duplicates("taxonID")

    fr = fr[(fr.taxonID != "") & (fr.locationID != "")]  # 4,633 records name no place, 6 no species
    fr = fr[~fr.occurrenceStatus.isin(C.DROP_STATUS)]
    fr = fr[~fr.confidenceFirstRecordEvent.isin(C.DROP_CONFIDENCE)]
    fr = fr.assign(year=pd.to_numeric(fr.firstRecordEvent, errors="coerce")).dropna(subset=["year"])
    first = (fr.sort_values("year")
               .groupby(["taxonID", "locationID"], as_index=False)
               .agg(year=("year", "min"), confidence=("confidenceFirstRecordEvent", "first")))

    taxa_ids = sorted(first.taxonID.unique(), key=int)
    reg_ids = sorted(first.locationID.unique(), key=int)
    ti = {t: i for i, t in enumerate(taxa_ids)}
    ri = {r: i for i, r in enumerate(reg_ids)}
    Y = np.full((len(taxa_ids), len(reg_ids)), np.inf, dtype=np.float32)
    first["t"] = first.taxonID.map(ti)
    first["r"] = first.locationID.map(ri)
    Y[first.t.to_numpy(), first.r.to_numpy()] = first.year.to_numpy()

    tx = tax.set_index("taxonID")
    names = fr.drop_duplicates("taxonID").set_index("taxonID").taxon
    taxa = pd.DataFrame({
        "id": taxa_ids,
        "name": [names.get(t, "") for t in taxa_ids],
        "group": [C.GROUPS.get(tx.taxaGroup.get(t, ""), C.OTHER_GROUP) for t in taxa_ids],
        "taxaGroup": [tx.taxaGroup.get(t, "") for t in taxa_ids],
        "kingdom": [tx.kingdom.get(t, "") for t in taxa_ids],
        "class": [tx["class"].get(t, "") for t in taxa_ids],
        "order": [tx.order.get(t, "") for t in taxa_ids],
        "family": [tx.family.get(t, "") for t in taxa_ids],
        "gbif": [tx.GBIFusageKey.get(t, "") for t in taxa_ids],
    })

    lc = loc.set_index("locationID")
    regions = pd.DataFrame({
        "id": reg_ids,
        "name": [lc.location.get(r, "") for r in reg_ids],
        "subregion": [lc.region.get(r, "") for r in reg_ids],
        "continent": [lc.continent.get(r, "") for r in reg_ids],
    })
    regions = _place(regions, files)
    records = first[["t", "r", "year", "confidence"]].rename(columns={"t": "taxon_idx", "r": "region_idx"})
    return Data(Y=Y, taxa=taxa, regions=regions, records=records.reset_index(drop=True))


def _place(regions: pd.DataFrame, files: dict[str, Path]) -> pd.DataFrame:
    idx: dict[str, tuple] = {}
    for layer in ("ne_10m_admin_0_map_subunits", "ne_50m_admin_0_map_units", "ne_50m_admin_0_countries"):
        for ft in json.loads(files[layer].read_text(encoding="utf-8"))["features"]:
            p = ft["properties"]
            for k in ("NAME", "NAME_LONG", "ADMIN", "GEOUNIT", "SUBUNIT", "NAME_EN", "FORMAL_EN", "BRK_NAME",
                      "NAME_SORT"):
                v = p.get(k)
                if v:
                    iso = p.get("ISO_A2_EH") or p.get("ISO_A2") or ""
                    idx.setdefault(_norm(v), (p.get("LABEL_Y"), p.get("LABEL_X"), "" if iso == "-99" else iso, layer))
    lat, lon, iso2, src = [], [], [], []
    for name in regions.name:
        if name in MANUAL_PLACES:
            a, b, c = MANUAL_PLACES[name]
            lat.append(a); lon.append(b); iso2.append(c); src.append("manual, approximate")
        elif _norm(name) in idx:
            a, b, c, layer = idx[_norm(name)]
            lat.append(a); lon.append(b); iso2.append(c); src.append(f"Natural Earth {layer}")
        else:
            lat.append(None); lon.append(None); iso2.append(""); src.append("none")
    iso2 = [ISO_FIX.get(name, code) for name, code in zip(regions.name, iso2)]
    return regions.assign(lat=lat, lon=lon, iso2=iso2, coordSource=src)


def write_regions_csv(d: Data, path: Path) -> None:
    d.regions.to_csv(path, index=False, quoting=csv.QUOTE_MINIMAL)
