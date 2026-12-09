"""A second "already present in this country" check for Today's watch lists: the GRIIS country checklists.

GRIIS, the Global Register of Introduced and Invasive Species (Invasive Species Specialist Group, ISSG), is published
on GBIF as one checklist dataset per country or territory. A checklist holds introduced species that GBIF may hold no
occurrence record of at all, so the GBIF occurrence count (gbif.py, gbif_accepted.py) misses them. This check was
suggested by Tim Adriaens, who maintains Belgium's checklist.

Like gbif_accepted.py this is a correction layer: data/stowaway.rl, data/BUILD.json, the capsules and the sealed
forecasts are hashed and are NOT touched. The module finds each country's GRIIS checklist through the GBIF registry
API, maps it to our places, reads its taxa (GBIF species API by datasetKey, nubKey = the backbone key), matches them to
our species by accepted GBIF key, and writes the small committed file results/griis.json that the site, the agent
tools, the export and the precompute apply to Today's lists only.

Raw responses are cached under data/raw/griis/ (gitignored): a re-run needs no network. Taxa pages are cached
trimmed to the fields used (nubKey, rank, status, name), each wrapped with the time it was fetched.
"""
from __future__ import annotations

import json
import re
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path
from typing import Callable

import relate

from . import config as C
from . import gbif_accepted

API = "https://api.gbif.org/v1"
ISSG = "cdef28b1-db4e-4c58-aa71-3c5238c2d0b5"   # GBIF publisher: Invasive Species Specialist Group ISSG
PREFIX = "Global Register of Introduced and Invasive Species"
RAW = C.RAW / "griis"
OUT = C.RESULTS / "griis.json"
UA = {"User-Agent": "stowaway-hackathon/0.2 (github.com/harshbhx/stowaway)"}
PAGE = 1000
SPECIES_RANKS = {"SPECIES", "SUBSPECIES", "VARIETY", "FORM", "INFRASPECIFIC_NAME", "INFRASUBSPECIFIC_NAME", "ABERRATION", "STRAIN"}

Fetch = Callable[[str], "dict | None"]   # url -> parsed JSON, {} on 404, None when the network failed


def _get(url: str) -> dict | None:
    """Same politeness as gbif.py: back off on 429/503, retry six times; None when it still fails."""
    for attempt in range(6):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r:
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


def _now() -> str:
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")


def _cached(path: Path, url: str, get: Fetch, trim: Callable[[dict], dict] = lambda b: b) -> dict | None:
    """{fetchedAt, body} for a url, from the cache file when it is there (a run cut short in mid-write asks again)."""
    if path.exists():
        try:
            return json.loads(path.read_text(encoding="utf-8"))
        except ValueError:
            pass
    body = get(url)
    if body is None:
        return None
    wrapped = {"fetchedAt": _now(), "body": trim(body)}
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(wrapped, separators=(",", ":"), ensure_ascii=False), encoding="utf-8")
    return wrapped


# ---------------------------------------------------------------------------------------------- the checklists
def country_part(title: str) -> str | None:
    """The place named in a GRIIS checklist title ("Global Register of Introduced and Invasive Species - Belgium" ->
    "Belgium"), or None for the other ISSG checklists (protected areas, the Global Invasive Species Database)."""
    t = title.strip()
    for pre in (PREFIX, "Global Register of Invasive and Introduced Species", "GRIIS Checklist of Introduced and Invasive Species"):
        if t.startswith(pre):
            rest = re.sub(r"^\W*(GRIIS\W*)?", "", t[len(pre):]).strip()
            return rest or None
    return None


def list_checklists(get: Fetch = _get, cache: Path | None = None) -> tuple[list[dict], list[str]]:
    """Every ISSG checklist dataset on GBIF whose title is a GRIIS country/territory checklist, as
    [{key, title, part, doi, modified, citation?}], plus the titles that were looked at and skipped."""
    cache = cache or RAW / "datasets"
    found, skipped, offset = [], [], 0
    while True:
        q = urllib.parse.urlencode({"type": "CHECKLIST", "publishingOrg": ISSG, "q": PREFIX, "limit": 200, "offset": offset})
        page = _cached(cache / f"{offset}.json", f"{API}/dataset/search?{q}", get,
                       lambda b: {"endOfRecords": b.get("endOfRecords"), "results": [
                           {k: r.get(k) for k in ("key", "title", "doi", "modified", "nameUsagesCount")} for r in b.get("results", [])]})
        if page is None:
            raise RuntimeError(f"GBIF dataset search failed at offset {offset}; run again to resume")
        body = page["body"]
        for r in body["results"]:
            part = country_part(r["title"] or "")
            if part and not (r["title"] or "").startswith("Protected Areas"):
                found.append({"key": r["key"], "title": r["title"], "part": part, "doi": r.get("doi"), "modified": r.get("modified"),
                              "usages": r.get("nameUsagesCount")})
            else:
                skipped.append(r["title"])
        if body.get("endOfRecords") or not body["results"]:
            return found, skipped
        offset += 200


# ---------------------------------------------------------------------------------------------- mapping to our places
def fold(s: str) -> str:
    s = unicodedata.normalize("NFKD", s.replace("\ufffd", "")).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", " ", s).strip()


# GRIIS naming -> the name our places use (folded). Sub-national checklists of a place we have (Hawaii, Azores...) match by name.
ALIASES = {
    "czechia": "czech republic", "cabo verde": "cape verde", "congo": "republic of the congo",
    "democratic republic of congo": "democratic republic of the congo", "eswatini swaziland": "eswatini",
    "falkland islands islas malvinas": "falkland islands", "federated states of micronesia": "micronesia",
    "korea democratic people s republic of": "north korea", "republic of korea": "south korea",
    "russian federation": "russia", "state of palestine": "palestine", "syrian arab republic": "syria",
    "brunei darussalam": "brunei", "saint martin french part": "saint martin", "virgin islands british": "virgin islands british",
    "pitcairn islands great britain": "pitcairn islands", "ascension island": "ascension",
    "united states contiguous ver 2 0 2022": "united states of america", "united states": "united states of america",
    "hawaii united states ver 2 0 2022": "hawaii", "alaska united states ver 2 0 2022": "alaska",
    "galapagos islands ecuador": "galapagos", "socotra archipelago yemen": "socotra island", "svalbard norway": "svalbard and jan mayen",
    "bonaire bonaire sint eustatius and saba": "bonaire", "curacao netherlands": "curacao", "sint maarten netherlands": "sint maarten",
    "mayotte france": "mayotte", "new caledonia france": "new caledonia", "azores portugal": "azores", "madeira portugal": "madeira",
    "saint helena saint helena ascension and tristan da cunha": "saint helena",
    "ascension island saint helena ascension and tristan da cunha": "ascension",
    "tristan da cunha saint helena ascension and tristan da cunha": "tristan da cunha",
    "british indian ocean territory": "chagos archipelago", "south georgia and the south sandwich islands": "south georgia and the south sandwich islands",
    "galpagos islands ecuador": "galapagos", "cte d ivoire": "cote d ivoire",   # a few GBIF titles hold U+FFFD for an accented letter
    "reunion": "reunion", "wallis and futuna": "wallis and futuna", "tokelau": "tokelau", "pitcairn islands": "pitcairn islands",
}


def map_checklists(checklists: list[dict], regions: list[dict]) -> tuple[dict[int, list[dict]], list[dict]]:
    """place id -> its checklists (normally one), and the checklists that map to none of our places, each with its title.
    regions: [{id, name, iso2}]. A checklist maps only when its title names a place of ours whole; a checklist of an
    island group inside a place (a Canary island, a Marshall atoll, a protected area) is reported unmapped, never guessed."""
    by_name: dict[str, list[int]] = {}
    for r in regions:
        by_name.setdefault(fold(r["name"]), []).append(int(r["id"]))
    mapped: dict[int, list[dict]] = {}
    unmapped = []
    for c in checklists:
        part = fold(c["part"])
        want = ALIASES.get(part, part)
        ids = by_name.get(want)
        if not ids:   # "<place>, <country>": a territory of a country, named by its first part
            ids = by_name.get(ALIASES.get(fold(c["part"].split(",")[0]), fold(c["part"].split(",")[0]))) if "," in c["part"] else None
        if ids and len(ids) == 1:
            mapped.setdefault(ids[0], []).append(c)
        else:
            unmapped.append({"key": c["key"], "title": c["title"]})
    return mapped, unmapped


# ---------------------------------------------------------------------------------------------- taxa
def _trim_taxa(body: dict) -> dict:
    return {"endOfRecords": body.get("endOfRecords"), "results": [
        [r.get("nubKey"), r.get("rank"), r.get("taxonomicStatus"), r.get("canonicalName") or r.get("scientificName")] for r in body.get("results", [])]}


def fetch_taxa(key: str, get: Fetch = _get, cache: Path | None = None) -> tuple[list[list], str] | None:
    """(usages [nubKey, rank, status, name] of a checklist, fetchedAt of its first page), or None when a page failed."""
    cache = (cache or RAW / "taxa") / key
    out, first, offset = [], None, 0
    while True:
        page = _cached(cache / f"{offset}.json", f"{API}/species?datasetKey={key}&limit={PAGE}&offset={offset}", get, _trim_taxa)
        if page is None:
            return None
        first = first or page["fetchedAt"]
        out += page["body"]["results"]
        if page["body"].get("endOfRecords") or not page["body"]["results"]:
            return out, first
        offset += PAGE


def binomial(name: str | None) -> str | None:
    """"Quercus rubra subsp. borealis" -> "quercus rubra" (the first two words, lower case); None when there are not two."""
    words = re.findall(r"[A-Za-z\u00d7-]+", name or "")
    words = [w for w in words if w != "\u00d7"]
    return f"{words[0]} {words[1]}".lower() if len(words) >= 2 else None


def match_taxa(usages: list[list], ours: dict[int, list[int]], by_name: dict[str, list[int]] | None = None) -> tuple[set[int], int, int]:
    """(our taxon ids on this checklist, species-level usages read, usages below species matched through their species name).
    ours: accepted GBIF key -> our taxon ids with it. A usage counts through its nubKey. A usage below species rank
    (subspecies, variety, form) has a nubKey of its own that is not its species', so it counts through its binomial
    when exactly one of our species has that name (by_name: lower-case binomial -> our taxon ids; without it they are skipped)."""
    ids: set[int] = set()
    species_level = below = 0
    for nub, rank, _status, name in usages:
        if rank not in SPECIES_RANKS:
            continue
        species_level += 1
        hit = ours.get(int(nub)) if nub is not None else None
        if hit is None and rank != "SPECIES" and by_name:
            cand = by_name.get(binomial(name) or "")
            if cand and len(cand) == 1:
                hit, below = cand, below + 1
        ids.update(hit or ())
    return ids, species_level, below


# ---------------------------------------------------------------------------------------------- inputs
def read_store() -> tuple[list[dict], list[dict]]:
    """Species [{id, gbif, name, checked}] with a GBIF key and places [{id, name, iso2}] (read-only)."""
    conn = relate.connect(str(C.DATA / "stowaway.rl"), read_only=True)
    try:
        taxa = [{"id": int(r["id"]), "gbif": r["gbif"], "name": r["name"], "checked": bool(r["checked"])} for r in conn.execute(
            "MATCH (t:Taxon) WHERE t.gbif IS NOT NULL AND t.gbif <> '' RETURN t.id AS id, t.gbif AS gbif, t.name AS name, coalesce(t.gbifChecked, false) AS checked ORDER BY id").fetchall()]
        regions = [{"id": int(r["id"]), "name": r["name"], "iso2": r["iso2"]} for r in conn.execute(
            "MATCH (r:Region) RETURN r.id AS id, r.name AS name, r.iso2 AS iso2 ORDER BY id").fetchall()]
    finally:
        conn.close()
    return taxa, regions


def accepted_keys(taxa: list[dict], remapped: dict[str, list[str]]) -> dict[int, list[int]]:
    """GBIF key -> our taxon ids, under the accepted key (results/gbif-accepted.json resolves the synonym ones; the
    stored key of a synonym is not used, it is another name)."""
    out: dict[int, list[int]] = {}
    for t in taxa:
        key = remapped.get(str(t["id"]), [t["gbif"], t["gbif"]])[1]
        if str(key).isdigit():
            out.setdefault(int(key), []).append(t["id"])
    return out


def build(checklists: list[dict], regions: list[dict], taxa: list[dict], remapped: dict, get: Fetch, workers: int = 4,
          taxa_fetch: Callable[[str], tuple[list[list], str] | None] | None = None) -> tuple[dict, dict]:
    """The committed document and a report of what failed. taxa_fetch(datasetKey) -> (usages, fetchedAt); default reads GBIF."""
    mapped, unmapped = map_checklists(checklists, regions)
    ours = accepted_keys(taxa, remapped)
    by_name: dict[str, list[int]] = {}
    for t in taxa:
        if t.get("name") and len(t["name"].split()) == 2:   # a binomial
            by_name.setdefault(" ".join(t["name"].lower().split()), []).append(t["id"])
    # only species GBIF was asked about (taxa with gbifChecked: every species in the top 150 of any list) can be on a Today list
    listed = {t["id"] for t in taxa if t.get("checked", True)}
    names = {int(r["id"]): r["name"] for r in regions}
    fetcher = taxa_fetch or (lambda k: fetch_taxa(k, get))
    # one checklist per place: when a place has two, the more recently modified one
    chosen = {p: sorted(cs, key=lambda c: c.get("modified") or "")[-1] for p, cs in mapped.items()}
    extra = [{"place": names[p], "dataset": c["key"]} for p, cs in mapped.items() for c in cs if c is not chosen[p]]
    keys = sorted({c["key"] for c in chosen.values()})
    with ThreadPoolExecutor(workers) as pool:
        got = dict(zip(keys, pool.map(fetcher, keys)))
    places, failed, species_level, throughName = {}, [], 0, 0
    for p, c in sorted(chosen.items()):
        g = got[c["key"]]
        if g is None:
            failed.append(c["key"])
            continue
        usages, fetched = g
        found, n, below = match_taxa(usages, ours, by_name)
        ids = found & listed
        species_level += n
        places[str(p)] = {"place": names[p], "dataset": c["key"], "title": c["title"], "doi": c.get("doi"), "modified": c.get("modified"),
                          "fetchedAt": fetched, "usages": len(usages), "speciesUsages": n,
                          "matched": len(found), "ids": sorted(ids)}
        throughName += below
    doc = {
        "what": "GRIIS country checklists (Global Register of Introduced and Invasive Species, published on GBIF by ISSG): "
                "our species that each checklist lists, for the 'already present in this country' check on Today's lists",
        "date": datetime.now(timezone.utc).date().isoformat(),
        "suggestedBy": "Tim Adriaens",
        "source": "GBIF registry and species API (datasetKey, nubKey), https://api.gbif.org/v1; publisher ISSG " + ISSG,
        "counts": {
            "checklistsFound": len(checklists), "placesMapped": len(places), "checklistsUnmapped": len(unmapped),
            "extraChecklistsForMappedPlaces": len(extra), "checklistsFailed": len(failed),
            "speciesPlacePairs": sum(len(v["ids"]) for v in places.values()),
            "speciesOnAnyChecklist": len({i for v in places.values() for i in v["ids"]}),
            "speciesPlacePairsAllSpecies": sum(v["matched"] for v in places.values()), "speciesThatCanBeListed": len(listed),
            "taxaWithGbifKey": len(taxa), "subspeciesMatchedByName": throughName,
        },
        "note": "places: place (Region) id -> its checklist (dataset key, title, DOI, when fetched), matched = how many of our species it lists, and ids = those among the "
                "species that can be on a Today list (taxa GBIF was asked about), by accepted GBIF key. "
                "unmapped: GRIIS checklists of territories that are not one of our places whole.",
        "places": places,
        "unmapped": sorted(unmapped, key=lambda u: u["title"]),
        "extra": extra,
    }
    return doc, {"failed": failed, "unmapped": unmapped}


def already_set_aside() -> set[tuple[int, int]]:
    """(taxon id, region id) pairs the GBIF check already sets aside: the store's SEEN_IN (10 or more records) and the accepted-key correction."""
    conn = relate.connect(str(C.DATA / "stowaway.rl"), read_only=True)
    try:
        seen = {(int(r["t"]), int(r["r"])) for r in conn.execute("MATCH (t:Taxon)-[s:SEEN_IN]->(r:Region) RETURN t.id AS t, r.id AS r").fetchall()}
    finally:
        conn.close()
    return seen | {(t, r) for t, r, _ in gbif_accepted.pairs()}


def beyond_gbif(doc: dict, have: set[tuple[int, int]]) -> dict[str, int]:
    """How many of the pairs the checklists set aside the GBIF check did not already: in all, and per place id."""
    new = [(t, p) for t, p in pairs(doc) if (t, p) not in have]
    out = {"all": len(new)}
    for _, p in new:
        out[str(p)] = out.get(str(p), 0) + 1
    return out


def run(workers: int = 4) -> dict:
    taxa, regions = read_store()
    checklists, skipped = list_checklists()
    print(f"griis: {len(checklists)} GRIIS checklists on GBIF ({len(skipped)} other ISSG checklists skipped), {len(taxa)} species with a GBIF key", flush=True)
    doc, report = build(checklists, regions, taxa, gbif_accepted.load()["remapped"], _get, workers)
    if report["failed"]:
        print(f"  NOT FETCHED (network): {len(report['failed'])} checklists; run again to retry.", flush=True)
        raise SystemExit(1)
    extra = beyond_gbif(doc, already_set_aside())
    doc["counts"]["pairsBeyondGbif"] = extra["all"]
    for p, v in doc["places"].items():
        v["beyondGbif"] = extra.get(p, 0)
    OUT.write_text(json.dumps(doc, separators=(",", ":"), ensure_ascii=False) + "\n", encoding="utf-8")
    print("  " + json.dumps(doc["counts"]), flush=True)
    print(f"  unmapped: {len(doc['unmapped'])}", flush=True)
    return doc


def load() -> dict:
    """The committed file, or an empty one."""
    return json.loads(OUT.read_text(encoding="utf-8")) if OUT.exists() else {"places": {}, "unmapped": [], "counts": {}}


def pairs(doc: dict | None = None) -> list[tuple[int, int]]:
    """(taxon id, region id) for every pair a GRIIS checklist sets aside."""
    doc = doc or load()
    return [(t, int(p)) for p, v in doc["places"].items() for t in v["ids"]]
