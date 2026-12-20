"""Live score: early signals for the sealed 2023 forecasts, from GBIF's public occurrence API.

Reads results/forecasts-2023.json (never writes it) and the committed store (data/stowaway.rl, read only) for each
pick's GBIF key, names and each place's country code. For every country it asks GBIF, with a handful of calls
(facet=speciesKey, several taxonKey values per call), how many occurrences of the sealed picks are recorded there
since 1 January 2024, then how many before 2024 for the picks that have any since. A pick is a signal when it has
at least one record dated 2024 or later and none before 2024: the species looks newly present. A GBIF record is a
signal, not a confirmed first record. The sealed forecast's real grading is in the 2030s (results/FORECASTS.md).

Writes results/live-score.json and results/LIVE-SCORE.md, and nothing else.
"""
from __future__ import annotations

import json
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone

from . import config as C

API = "https://api.gbif.org/v1/occurrence/search"
USER_AGENT = "stowaway-live-score/1.0 (+https://github.com/harshbhx/stowaway)"
SINCE = 2024                 # the sealed window opens 1 January 2024
CHUNK = 40                   # taxonKey values per call
DELAY = 0.25                 # seconds between calls
RETRIES = 5
MAX_CALLS = 3000             # hard cap on calls in one run
MAX_ERROR_SHARE = 0.05       # more failed calls than this share of calls: fail, write nothing
HISTORY_KEEP = 800
FORECAST = C.RESULTS / "forecasts-2023.json"
OUT_JSON = C.RESULTS / "live-score.json"
OUT_MD = C.RESULTS / "LIVE-SCORE.md"
STORE = C.DATA / "stowaway.rl"
GROUP_LABEL = {"all": "overall", "plants": "plants", "insects": "insects", "other": "other"}


class TooManyErrors(RuntimeError):
    pass


class Client:
    """GBIF GET with a polite User-Agent, a delay between calls, retries with backoff and a hard cap on calls."""

    def __init__(self, fetch=None, delay: float = DELAY, max_calls: int = MAX_CALLS, sleep=time.sleep):
        self._fetch, self.delay, self.max_calls, self._sleep = fetch or self._http, delay, max_calls, sleep
        self.calls = 0          # calls attempted (each retry counts)
        self.requests = 0       # distinct requests
        self.failed = 0         # requests that still failed after every retry

    @staticmethod
    def _http(url: str) -> dict:
        req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT, "Accept": "application/json"})
        with urllib.request.urlopen(req, timeout=60) as r:
            return json.load(r)

    def get(self, params: dict) -> dict | None:
        url = API + "?" + urllib.parse.urlencode(params, doseq=True, safe=",*")
        self.requests += 1
        for attempt in range(RETRIES):
            if self.calls >= self.max_calls:
                raise TooManyErrors(f"hard cap of {self.max_calls} GBIF calls reached")
            self.calls += 1
            self._sleep(self.delay)
            try:
                return self._fetch(url)
            except urllib.error.HTTPError as e:
                if e.code not in (429, 500, 502, 503, 504):
                    break
            except Exception:  # noqa: BLE001  network hiccup: back off and retry
                pass
            self._sleep(2 ** attempt)
        self.failed += 1
        return None


def species_counts(client: Client, country: str, keys: list[int], years: str) -> tuple[dict[int, int], int]:
    """GBIF occurrences per species key in a country in a year range, over chunks of keys. Returns (counts, failed chunks)."""
    out: dict[int, int] = {}
    bad = 0
    for i in range(0, len(keys), CHUNK):
        part = keys[i:i + CHUNK]
        body = client.get({"country": country, "taxonKey": part, "year": years, "limit": 0,
                           "facet": "speciesKey", "facetLimit": len(part) + 5})
        if body is None:
            bad += 1
            continue
        for f in body.get("facets") or []:
            for c in f.get("counts") or []:
                out[int(c["name"])] = int(c["count"])
    return out, bad


def first_date(client: Client, country: str, key: int) -> str | None:
    """Earliest event date among a species' records in a country since SINCE (GBIF can't sort: reads up to 300)."""
    body = client.get({"country": country, "taxonKey": key, "year": f"{SINCE},*", "limit": 300})
    dates = sorted(str(r["eventDate"])[:10] for r in (body or {}).get("results", []) if r.get("eventDate"))
    return dates[0] if dates else None


def gbif_link(key: int, country: str) -> str:
    return f"https://www.gbif.org/occurrence/search?taxon_key={key}&country={country}&year={SINCE},*"


def load_inputs(forecast: dict | None = None, store=None):
    """Sealed lists, plus {taxon id: info} and {place id: info} from the committed store (read only)."""
    doc = forecast if forecast is not None else json.loads(FORECAST.read_text(encoding="utf-8"))
    ids = sorted({t for l in doc["lists"] for t, _ in l["picks"]})
    if store is None:
        import relate
        conn = relate.connect(str(STORE), read_only=True)
        try:
            taxa = conn.execute("MATCH (t:Taxon) WHERE t.id IN $ids RETURN t.id AS id, t.name AS name, t.gbif AS gbif, t.common AS common",
                                {"ids": ids}).fetchall()
            regions = conn.execute("MATCH (r:Region) RETURN r.id AS id, r.name AS name, r.iso2 AS iso2").fetchall()
        finally:
            conn.close()
    else:
        taxa, regions = store
    return doc, {int(t["id"]): t for t in taxa}, {int(r["id"]): r for r in regions}


def plan(doc: dict, taxa: dict, regions: dict) -> dict:
    """Group the sealed picks by country. Each pick is one (place, taxon) with its best rank on that place's lists.

    Returns {"countries": {iso2: {"proper": place id or None, "keys": set, "picks": [...]}}, "unchecked": {...}}.
    A place is 'proper' when it is the country itself; places sharing a code with it (islands, territories) are
    flagged shared, because GBIF's country filter can't tell them apart.
    """
    shared_codes: dict[str, int] = {}
    for r in regions.values():
        if r["iso2"]:
            shared_codes[r["iso2"]] = shared_codes.get(r["iso2"], 0) + 1
    best: dict[tuple[int, int], tuple[int, str]] = {}
    for l in doc["lists"]:
        for rank, (t, _) in enumerate(l["picks"], 1):
            k = (l["place"], t)
            if k not in best or (rank, l["group"] != "all") < (best[k][0], best[k][1] != "all"):
                best[k] = (rank, l["group"])
    countries: dict[str, dict] = {}
    unchecked = {"noCountry": 0, "noGbifKey": 0}
    for (place, t), (rank, group) in sorted(best.items()):
        r, tx = regions[place], taxa[t]
        if not r["iso2"]:
            unchecked["noCountry"] += 1
            continue
        if not tx["gbif"]:
            unchecked["noGbifKey"] += 1
            continue
        iso = r["iso2"]
        shared = shared_codes[iso] > 1 and C.COUNTRY_PROPER.get(iso) != r["name"]
        c = countries.setdefault(iso, {"keys": set(), "picks": []})
        c["keys"].add(int(tx["gbif"]))
        c["picks"].append({"place": place, "placeName": r["name"], "country": iso, "sharedCountry": shared,
                           "taxon": t, "scientific": tx["name"], "common": tx["common"] or "",
                           "gbifKey": int(tx["gbif"]), "rank": rank, "list": GROUP_LABEL.get(group, group)})
    return {"countries": countries, "unchecked": unchecked}


def score(doc: dict, taxa: dict, regions: dict, client: Client, log=lambda s: None) -> dict:
    p = plan(doc, taxa, regions)
    signals, present, picks_checked, picks_failed = [], [], 0, 0
    countries = p["countries"]
    for n, iso in enumerate(sorted(countries), 1):
        c = countries[iso]
        keys = sorted(c["keys"])
        after, bad_a = species_counts(client, iso, keys, f"{SINCE},*")
        seen_after = [k for k in keys if after.get(k, 0) > 0]
        before, bad_b = species_counts(client, iso, seen_after, f"*,{SINCE - 1}") if seen_after else ({}, 0)
        if bad_a or bad_b:
            picks_failed += len(c["picks"])
            log(f"  {iso}: some calls failed, picks not scored")
            continue
        dates: dict[int, str | None] = {}
        for pick in c["picks"]:
            picks_checked += 1
            k = pick["gbifKey"]
            a, b = after.get(k, 0), before.get(k, 0)
            if a == 0:
                continue
            row = {**pick, "recordsSince2024": a, "recordsBefore2024": b, "gbifSearch": gbif_link(k, iso)}
            if b == 0:
                if k not in dates:
                    dates[k] = first_date(client, iso, k)
                signals.append({**row, "firstDate": dates[k]})
            else:
                present.append(row)
        if n % 20 == 0:
            log(f"  {n}/{len(countries)} countries, {client.calls} calls")
    if client.requests and client.failed / client.requests > MAX_ERROR_SHARE:
        raise TooManyErrors(f"{client.failed} of {client.requests} GBIF requests failed")
    order = lambda r: (r["sharedCountry"], r["country"], r["rank"], r["placeName"], r["scientific"])
    signals.sort(key=order)
    present.sort(key=order)
    return {"picksChecked": picks_checked, "picksNotScored": picks_failed, **p["unchecked"], "signals": signals,
            "alreadyPresent": present, "countries": len(countries)}


def summarise(res: dict) -> dict:
    s, a = res["signals"], res["alreadyPresent"]
    return {"picksChecked": res["picksChecked"],
            "signals": sum(not r["sharedCountry"] for r in s),
            "signalsSharedCountry": sum(r["sharedCountry"] for r in s),
            "alreadyPresent": sum(not r["sharedCountry"] for r in a),
            "alreadyPresentSharedCountry": sum(r["sharedCountry"] for r in a)}


def build(res: dict, client: Client, now: datetime, seconds: float, previous: dict | None) -> dict:
    head = summarise(res)
    history = [h for h in (previous or {}).get("history", []) if h["date"] != now.date().isoformat()]
    history.append({"date": now.date().isoformat(), "picksChecked": head["picksChecked"], "signals": head["signals"],
                    "signalsSharedCountry": head["signalsSharedCountry"], "alreadyPresent": head["alreadyPresent"]})
    forecast = json.loads(FORECAST.read_text(encoding="utf-8")) if FORECAST.exists() else {}
    return {
        "what": "Early signals for STOWAWAY's sealed 2023 forecasts, from GBIF occurrence records dated 2024 or later",
        "ranAt": now.replace(microsecond=0).isoformat(), "ranOn": now.date().isoformat(), "since": f"{SINCE}-01-01",
        "sealed": {"file": "results/forecasts-2023.json", "sealedOn": forecast.get("sealedOn"), "window": forecast.get("window")},
        "rule": "A signal is a sealed pick with at least one GBIF occurrence in that place's country dated 2024 or later "
                "and none before 2024.",
        "headline": head,
        "notChecked": {"noCountryCode": res["noCountry"], "noGbifKey": res["noGbifKey"], "failedCalls": res["picksNotScored"]},
        "run": {"gbifRequests": client.requests, "gbifCalls": client.calls, "failedRequests": client.failed,
                "seconds": round(seconds, 1), "countries": res["countries"], "chunk": CHUNK},
        "signals": res["signals"], "alreadyPresent": res["alreadyPresent"], "history": history[-HISTORY_KEEP:],
        "source": "GBIF.org, GBIF Occurrence Search API (https://api.gbif.org/v1/occurrence/search), accessed on the run date. https://www.gbif.org",
    }


def name_of(r: dict) -> str:
    return f"{r['common']} (*{r['scientific']}*)" if r["common"] else f"*{r['scientific']}*"


def markdown(doc: dict) -> str:
    h, run, nc = doc["headline"], doc["run"], doc["notChecked"]
    sig = [r for r in doc["signals"] if not r["sharedCountry"]]
    sh = [r for r in doc["signals"] if r["sharedCountry"]]

    def table(rows: list[dict], first: str) -> str:
        if not rows:
            return "_None._\n"
        out = [f"| {first} | Species | Rank on sealed list | First GBIF date | Records since 2024 | GBIF |", "|---|---|---|---|---|---|"]
        for r in rows:
            out.append(f"| {r['placeName']} | {name_of(r)} | {r['rank']} ({r['list']}) | {r['firstDate'] or 'n/a'} | "
                       f"{r['recordsSince2024']} | [search]({r['gbifSearch']}) |")
        return "\n".join(out) + "\n"

    hist = doc["history"][-30:]
    trend = "\n".join(["| Date | Picks checked | Signals | Signals in shared-country places | Already present |", "|---|---|---|---|---|",
                       *[f"| {x['date']} | {x['picksChecked']:,} | {x['signals']} | {x['signalsSharedCountry']} | {x['alreadyPresent']} |"
                         for x in reversed(hist)]])
    return f"""# Live score: early signals for the sealed forecasts

Updated {doc['ranAt']} (UTC) by `stowaway score-live`, daily. Data: [`live-score.json`](live-score.json).

**{h['signals']} signals** among {h['picksChecked']:,} sealed picks checked. A signal is a pick with at least one GBIF
occurrence in that place's country dated 2024 or later and none before 2024: the species looks newly present.
{h['alreadyPresent']} more picks have records both before and after 2024 (already present, not new).
{h['signalsSharedCountry']} further signals are in places that share a country code with another place (islands and
territories); GBIF can't tell them apart, so they are listed separately below and not counted in the headline.

## Read this first

- A GBIF record is a signal, not a confirmed first record. It may be a misidentification, a captive or garden record,
  a record moved or re-dated, or a species GBIF simply had not published for that country before.
- GBIF lags and has gaps: records arrive months or years after the observation, and coverage is uneven between countries.
- The sealed forecast's real grading is in the 2030s, against a later release of FirstRecords. This page is an early,
  informal look and is not part of that grading.
- Nothing here changes the sealed file (`results/forecasts-2023.json`) or the registered test.
- Counts are by country code. The sealed lists were built from records up to 2023.

## Signals

{table(sig, 'Place')}
## Signals in places that share a country code

GBIF's country filter covers the whole code, so the signal may belong to a neighbouring island or territory.

{table(sh, 'Place')}
## Trend

{trend}

## This run

{run['gbifRequests']:,} GBIF requests ({run['gbifCalls']:,} calls including retries, {run['failedRequests']} failed) over
{run['countries']} country codes in {run['seconds']} seconds. Not checked: {nc['noCountryCode']} picks in places with no country
code, {nc['noGbifKey']} picks with no GBIF key, {nc['failedCalls']} picks whose calls failed.

Source: GBIF.org, GBIF Occurrence Search API, accessed on the run date. https://www.gbif.org
"""


def write(doc: dict) -> None:
    OUT_JSON.write_text(json.dumps(doc, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    OUT_MD.write_text(markdown(doc), encoding="utf-8")


def run(client: Client | None = None) -> dict:
    t0 = time.time()
    client = client or Client()
    doc, taxa, regions = load_inputs()
    previous = json.loads(OUT_JSON.read_text(encoding="utf-8")) if OUT_JSON.exists() else None
    try:
        res = score(doc, taxa, regions, client, log=lambda s: print(s, flush=True))
    except TooManyErrors as e:
        print(f"score-live failed, nothing written: {e}", file=sys.stderr)
        raise SystemExit(1)
    out = build(res, client, datetime.now(timezone.utc), time.time() - t0, previous)
    write(out)
    h = out["headline"]
    print(f"score-live: {h['picksChecked']} picks, {h['signals']} signals ({h['signalsSharedCountry']} in shared-country places), "
          f"{client.calls} calls, {out['run']['seconds']}s")
    return out
