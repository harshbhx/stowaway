"""stowaway validate: STOWAWAY's lists against the official watch lists biosecurity agencies use.

EXPLORATORY. Defined on 9 December 2026, after the registered test ran. It changes nothing that test, the
sealed forecasts or any hashed file depend on, and it reads only committed files: data/stowaway.rl,
data/capsules/2000.rl and 2010.rl, results/forecasts-2023.json and data/external/ (the official lists,
fetched once by `stowaway validate --fetch`, see stowaway/official.py).

Part 1, today. Of the species on the sealed 2023 lists for each EU member state, how many are on the EU's
list of invasive alien species of Union concern? For each EPPO member country, how many are on EPPO's
A1, A2 or Alert list? The two simple rules of the registered test are ranked on the same places, groups and
list lengths, after the same set-asides, and counted the same way.

Part 2, ahead of the authorities. For each species the EU added to the Union list (2016 to 2025), was it
already on STOWAWAY's top 20 for at least one EU member state in the sealed capsule as of 2000 (or 2010),
years before it was listed? Same for the simple rules. Then the same question for EPPO's lists, by the
year EPPO first listed each pest.
"""
from __future__ import annotations

import csv
import hashlib
import json
import time
from dataclasses import dataclass, field

import numpy as np
import relate

from . import config as C
from .official import EXTERNAL, Name, parse
from .verify import FORECAST_SHA

K = 20                     # the list the site shows and the sealed forecasts hold
K_WIDE = 100               # the registered test's list length, reported alongside
CAPSULES = (2000, 2010)
GROUPS = ("all", *C.GROUP_ORDER)
METHODS = ("graph", "size", "neighbour")
OUT_MD, OUT_JSON = C.RESULTS / "VALIDATION.md", C.RESULTS / "validation.json"
ALIASES = {"Czechia": "Czech Republic", "Republic of North Macedonia": "North Macedonia",
           "Russian Federation": "Russia", "T\u00fcrkiye": "Turkey"}


def _csv(name: str) -> list[dict]:
    with open(EXTERNAL / name, encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))


def _split(s: str) -> list[str]:
    return [x.strip() for x in (s or "").split(";") if x.strip()]


# ---------------------------------------------------------------- the stores, as arrays

@dataclass
class Store:
    ids: np.ndarray            # taxon ids, ascending (the row order)
    names: list[str]
    gbif: list[str]
    group: np.ndarray          # index into C.GROUP_ORDER
    places: dict[int, int]     # region id -> column
    pname: list[str]
    iso2: list[str]
    sub: np.ndarray            # sub-region index per column
    Y: np.ndarray              # first year recorded, inf if never
    seen: np.ndarray | None = None              # GBIF holds >= 10 records there (full store only)
    q: dict = field(default_factory=dict)       # asOf -> (groups, places, places) route strengths


def load(path, route_years=(), seen: bool = False) -> Store:
    conn = relate.connect(str(C.ROOT / path), read_only=True)
    ex = lambda q, p=None: conn.execute(q, p or {}).fetchall()
    tx = ex("MATCH (t:Taxon) RETURN t.id AS id, t.name AS name, t.gbif AS gbif, t.group AS g ORDER BY id")
    rg = ex("MATCH (r:Region) RETURN r.id AS id, r.name AS name, r.iso2 AS iso2, r.subregion AS sub ORDER BY id")
    ti = {r["id"]: i for i, r in enumerate(tx)}
    places = {r["id"]: j for j, r in enumerate(rg)}
    subs = sorted({r["sub"] for r in rg})
    Y = np.full((len(tx), len(rg)), np.inf)
    for r in ex("MATCH (t:Taxon)-[r:RECORDED_IN]->(p:Region) RETURN t.id AS t, p.id AS p, r.year AS y"):
        Y[ti[r["t"]], places[r["p"]]] = r["y"]
    st = Store(np.array([r["id"] for r in tx]), [r["name"] or "" for r in tx], [str(r["gbif"] or "") for r in tx],
               np.array([C.GROUP_ORDER.index(r["g"]) for r in tx]), places, [r["name"] for r in rg],
               [r["iso2"] or "" for r in rg], np.array([subs.index(r["sub"]) for r in rg]), Y)
    st.seen = np.zeros(Y.shape, dtype=bool)        # sealed capsules carry no GBIF evidence
    if seen:
        for r in ex("MATCH (t:Taxon)-[:SEEN_IN]->(p:Region) RETURN t.id AS t, p.id AS p"):
            st.seen[ti[r["t"]], places[r["p"]]] = True
    for T in route_years:
        q = np.zeros((len(C.GROUP_ORDER), len(rg), len(rg)))
        for r in ex("MATCH (a:Region)-[r:ROUTE {asOf: $T}]->(b:Region) RETURN a.id AS a, b.id AS b, r.group AS g, r.q AS q", {"T": T}):
            q[C.GROUP_ORDER.index(r["g"]), places[r["a"]], places[r["b"]]] = r["q"]
        st.q[T] = q
    conn.close()
    return st


def graph_scores(st: Store, T: int) -> np.ndarray:
    """queries/watchlist.cypher as arrays, from the capsule's own routes: 1 - exp(sum w log(1 - q)) + 1e-6 spread,
    for species with at least one kept route into the place; -inf for the rest (the query never returns them)."""
    P = st.Y <= T
    W = np.where(st.Y > T - C.RECENT_YEARS, 1.0, C.OLD_WEIGHT) * P
    spread = P.sum(axis=1)
    S = np.full(P.shape, -np.inf)
    for g in range(len(C.GROUP_ORDER)):
        m, q = st.group == g, st.q[T][g]
        with np.errstate(divide="ignore"):
            lq = W[m] @ np.where(q > 0, np.log(1.0 - q), 0.0)
        reach = (P[m].astype(float) @ (q > 0).astype(float)) > 0
        S[m] = np.where(reach, 1.0 - np.exp(lq) + 0.000001 * spread[m][:, None], -np.inf)
    return S


def rule_scores(st: Store, T: int) -> dict[str, np.ndarray]:
    """The registered test's simple rules (stowaway.model.size_rule and neighbour_rule)."""
    P = st.Y <= T
    size = np.repeat(P.sum(axis=1, keepdims=True).astype(float), P.shape[1], axis=1)
    same = (st.sub[:, None] == st.sub[None, :]).astype(float)
    np.fill_diagonal(same, 0.0)
    return {"size": size, "neighbour": P.astype(float) @ same + 1e-3 * size}


def possibly_native(st: Store, T: int) -> np.ndarray:
    """stowaway.model.possibly_native: widespread for 50+ years, yet never in the place's sub-region."""
    P = st.Y <= T
    in_sub = np.stack([P[:, st.sub == s].any(axis=1) for s in range(st.sub.max() + 1)], axis=1)
    old = np.where(P, st.Y, np.inf).min(axis=1) <= T - C.NATIVE_MIN_AGE
    return ((P.sum(axis=1) >= C.NATIVE_MIN_REGIONS) & old)[:, None] & ~in_sub[:, st.sub]


def top(st: Store, score: np.ndarray, ok: np.ndarray, k: int) -> list[int]:
    """Row indices of the top k among ok rows: score descending, then taxon id ascending (as the queries do)."""
    idx = np.where(ok & np.isfinite(score))[0]
    return [int(i) for i in idx[np.lexsort((st.ids[idx], -score[idx]))][:k]]


# ---------------------------------------------------------------- official lists and matching

@dataclass
class Entry:
    key: str
    name: str                  # as listed (EU) or EPPO's preferred name
    lists: str
    year: int                  # year listed (EU: regulation adopted; EPPO: first added to any of its lists)
    current: bool
    source_names: list[str]    # synonyms and later names the source itself gives
    regulation: str = ""


def eu_entries() -> list[Entry]:
    return [Entry(f"eu:{i}", r["name_listed"], "Union list", int(r["year_listed"]), True,
                  _split(r["synonyms_listed"]) + _split(r["later_names"]) + [r["easin_name"]] + _split(r["easin_synonyms"]),
                  f"Implementing Regulation {r['regulation']}")
            for i, r in enumerate(_csv("eu_union_list.csv"), 1)]


def eppo_entries() -> list[Entry]:
    rows, names = _csv("eppo_lists.csv"), {r["eppocode"]: r for r in _csv("eppo_names.csv")}
    out = {}
    for r in rows:
        c = r["eppocode"]
        e = out.setdefault(c, Entry(f"eppo:{c}", r["organism_prefname"], "", 9999, False,
                                    _split(names.get(c, {}).get("other_names", ""))))
        e.year = min(e.year, int(r["yr_add"]))
        if r["list"] in ("A1", "A2", "Alert") and not r["yr_del"]:
            e.current, e.lists = True, "/".join(x for x in (e.lists, r["list"]) if x)
    return list(out.values())


def _index(st: Store) -> dict[str, list[tuple[int, str | None]]]:
    idx: dict[str, list] = {}
    for i, n in enumerate(st.names):
        p = parse(n)
        if p:
            idx.setdefault(p.species, []).append((i, p.infra))
    return idx


def _hits(p: Name | None, idx: dict, widen: bool) -> dict[int, bool]:
    """STOWAWAY rows the name covers -> whether the row is exactly that name (same infraspecific epithet, or none)."""
    if p is None:
        return {}
    return {i: infra == p.infra for i, infra in idx.get(p.species, [])
            if p.infra is None or infra == p.infra or (infra is None and widen and not p.strict)}


TIERS = ("listed name", "synonym given by the source", "GBIF backbone")


def match(entries: list[Entry], st: Store, gbif: dict[str, dict]) -> dict[str, dict]:
    """Each official entry -> the STOWAWAY taxa it names, trying in turn: the name as listed (a listed
    subspecies or variety also matches a record of the bare species); synonyms the source gives; GBIF's
    backbone (same key, the accepted name, or a synonym GBIF gives). The first step that finds a taxon wins.
    A STOWAWAY taxon named by two entries (EPPO lists a pest and its subspecies apart) goes to the entry that
    names it exactly, then to the earlier step, then to the first name alphabetically, so no pick counts twice."""
    idx = _index(st)
    by_key: dict[str, set[int]] = {}
    for i, k in enumerate(st.gbif):
        if k:
            by_key.setdefault(k, set()).add(i)
    found: dict[str, tuple[str, dict[int, bool]]] = {}
    for e in entries:
        tier, hit = TIERS[0], _hits(parse(e.name), idx, True)
        if not hit:
            tier, hit = TIERS[1], {}
            for n in e.source_names:
                for i, exact in _hits(parse(n), idx, False).items():
                    hit[i] = hit.get(i, False) or exact
        if not hit:
            g = gbif.get(e.name, {})
            if g.get("match_type") == "EXACT":
                tier = TIERS[2]
                hit = {i: True for i in by_key.get(str(g.get("usage_key")), set()) | by_key.get(str(g.get("accepted_key")), set())}
                for n in [g.get("accepted_name", "")] + _split(g.get("synonyms", "")):
                    for i, exact in _hits(parse(n), idx, False).items():
                        hit[i] = hit.get(i, False) or exact
        found[e.key] = (tier, hit)
    owner: dict[int, tuple] = {}
    for e in entries:
        tier, hit = found[e.key]
        for i, exact in hit.items():
            rank = (not exact, TIERS.index(tier), e.name)
            if i not in owner or rank < owner[i][0]:
                owner[i] = (rank, e.key)
    out = {}
    for e in entries:
        tier, hit = found[e.key]
        rows = sorted(i for i in hit if owner[i][1] == e.key)
        out[e.key] = {"rows": rows, "tier": tier if rows else "unmatched"}
    return out


def places_of(st: Store, names: list[str]) -> tuple[list[int], list[str]]:
    by_name = {n: j for j, n in enumerate(st.pname)}
    cols, missing = [], []
    for n in names:
        j = by_name.get(ALIASES.get(n, n))
        (cols.append(j) if j is not None else missing.append(n))
    return cols, missing


def stamp(paths) -> dict[str, str]:
    return {str(p.relative_to(C.ROOT)).replace("\\", "/"): hashlib.sha256(p.read_bytes()).hexdigest() for p in paths}


def run() -> dict:
    from . import validate_parts as V
    from .validate_report import render
    t0 = time.time()
    raw = (C.RESULTS / "forecasts-2023.json").read_bytes()
    assert hashlib.sha256(raw).hexdigest() == FORECAST_SHA, "results/forecasts-2023.json is not the sealed file"
    sealed = json.loads(raw)
    full = load("data/stowaway.rl", seen=True)
    caps = {T: load(f"data/capsules/{T}.rl", [T]) for T in CAPSULES}
    gbif = {r["name"]: r for r in _csv("gbif_names.csv")}
    counts = {(r["gbif_key"], r["iso2"]): int(r["records"]) for r in _csv("gbif_country_counts.csv")}
    checked = set((C.DATA / "gbif" / "checked.txt").read_text(encoding="utf-8").split()) | {k for k, _ in counts}
    present = V.in_gbif(full, counts)        # builds the lists: the same kind of evidence the sealed lists had
    by_species = {(r["gbif_key"], r["iso2"]): int(r["records"]) for r in _csv("gbif_species_counts.csv")}
    already = present | V.in_gbif(full, by_species)   # counts the hits: asked of the accepted species
    eu, eppo = eu_entries(), eppo_entries()
    eu_names = [r["name"] for r in _csv("eu_member_states.csv")]
    eppo_names = [r["name"] for r in _csv("eppo_member_countries.csv")]
    res = {
        "what": "STOWAWAY's watch lists against official watch lists (EU Union list; EPPO A1, A2 and Alert lists)",
        "exploratory": True,
        "note": "Defined after the registered test; not pre-registered. Reads committed files only.",
        "command": "stowaway validate",
        "inputs": stamp([C.RESULTS / "forecasts-2023.json", C.DATA / "stowaway.rl",
                         *[C.DATA / "capsules" / f"{T}.rl" for T in CAPSULES], C.DATA / "gbif" / "checked.txt",
                         *sorted(EXTERNAL.glob("*.csv"))]),
        "sources": json.loads((EXTERNAL / "sources.json").read_text(encoding="utf-8"))["sources"],
    }
    now = [e for e in eppo if e.current]
    m_eu, m_eppo = match(eu, full, gbif), match(eppo, full, gbif)
    res["matching"] = {"eu": V.matching(eu, m_eu), "eppo": V.matching(now, m_eppo)}
    eu_cols, eu_missing = places_of(full, eu_names)
    ep_cols, ep_missing = places_of(full, eppo_names)
    res["places"] = {"eu": {"names": [full.pname[j] for j in eu_cols], "notInFirstRecords": eu_missing},
                     "eppo": {"names": [full.pname[j] for j in ep_cols], "notInFirstRecords": ep_missing}}
    res["today"] = {"eu": V.today(full, sealed, eu, m_eu, eu_cols, present, already, checked),
                    "eppo": V.today(full, sealed, now, m_eppo, ep_cols, present, already, checked)}
    res["ahead"] = {"eu": V.ahead(full, caps, eu, m_eu, eu_names), "eppo": V.ahead(full, caps, eppo, m_eppo, eppo_names)}
    res["parity"] = V.parity(caps)
    res["headline"] = V.headline(res)
    OUT_JSON.write_text(json.dumps(res, indent=1, ensure_ascii=False) + "\n", encoding="utf-8", newline="\n")
    OUT_MD.write_text(render(res), encoding="utf-8", newline="\n")
    print(res["headline"])
    print(f"wrote {OUT_MD.relative_to(C.ROOT)} and {OUT_JSON.relative_to(C.ROOT)} in {time.time() - t0:.1f} s")
    return res
