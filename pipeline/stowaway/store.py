"""Write the Relate stores: the full graph and the sealed capsules.

Routes are learned inside Relate (queries/learn/). Each sealed capsule learns its own routes from
its own records, so a capsule's routes cannot depend on anything after its year.

data/stowaway.rl          every first record up to 2023, routes for every capsule year, indexes
data/capsules/<T>.rl      sealed: only records up to T and the routes for T, nothing after
"""
from __future__ import annotations

import hashlib
import json
import math
import shutil
import subprocess
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
import relate

from . import config as C
from .data import Data
from . import gbif, learn_relate

BATCH = 5000


def _q(path: Path) -> str:
    return (C.QUERIES / path).read_text(encoding="utf-8") if isinstance(path, str) else path.read_text(encoding="utf-8")


def capsule_years() -> list[int]:
    return C.CAPSULES + [C.TODAY]


def capsule_role(T: int) -> str:
    if T in C.TUNE_YEARS:
        return "tune"
    if T in C.TEST_YEARS:
        return "test"
    if T in C.PARTIAL_YEARS:
        return "partial"
    return "today"


def genome(d: Data, T: int) -> np.ndarray:
    """24 numbers per species: for each of the 12 world sub-regions, how many places it is in
    (log scale) and how early it got there. Unit length, for cosine similarity."""
    P = d.Y <= T
    sub = d.subregion_idx
    n = sub.max() + 1
    g = np.zeros((d.Y.shape[0], 2 * n), dtype=np.float32)
    for s in range(n):
        cols = sub == s
        cnt = P[:, cols].sum(axis=1)
        first = np.where(P[:, cols], d.Y[:, cols], np.inf).min(axis=1)
        g[:, 2 * s] = np.log1p(cnt)
        g[:, 2 * s + 1] = np.where(np.isfinite(first), (T + 1 - first) / 250.0, 0.0)
    norm = np.linalg.norm(g, axis=1, keepdims=True)
    return np.where(norm > 0, g / np.maximum(norm, 1e-9), g)


def _batches(rows: list, size: int = BATCH):
    for i in range(0, len(rows), size):
        yield rows[i:i + size]


def write_store(path: Path, d: Data, years: list[int], upto: int | None, sealed: bool) -> dict:
    """Write one .rl store. upto=None keeps every record; otherwise only records up to that year.

    Only the unsealed store carries present-day extras from GBIF (common names and occurrence evidence).
    Sealed capsules never do: a common name or a present-day record could hint at what happened later."""
    if path.exists():
        path.unlink()
    for side in path.parent.glob(path.name + "*"):
        side.unlink()
    path.parent.mkdir(parents=True, exist_ok=True)
    conn = relate.connect(str(path))
    ex = conn.execute
    ex("CREATE CONSTRAINT region_id FOR (r:Region) REQUIRE r.id IS UNIQUE")
    ex("CREATE CONSTRAINT taxon_id FOR (t:Taxon) REQUIRE t.id IS UNIQUE")
    ex("CREATE CONSTRAINT subregion_name FOR (s:Subregion) REQUIRE s.name IS UNIQUE")
    ex("CREATE CONSTRAINT continent_name FOR (c:Continent) REQUIRE c.name IS UNIQUE")
    ex("CREATE INDEX recorded_year FOR ()-[r:RECORDED_IN]-() ON (r.year)")
    ex("CREATE INDEX route_asof FOR ()-[r:ROUTE]-() ON (r.asOf)")

    regs = d.regions
    conts = sorted(regs.continent.unique())
    subs = regs.drop_duplicates("subregion")[["subregion", "continent"]]
    ex("UNWIND $rows AS c CREATE (:Continent {name: c})", {"rows": conts})
    ex("UNWIND $rows AS s MATCH (c:Continent {name: s.c}) CREATE (:Subregion {name: s.s})-[:IN]->(c)",
       {"rows": [{"s": s, "c": c} for s, c in subs.itertuples(index=False)]})
    region_rows = [
        {"id": int(r.id), "name": r.name, "subregion": r.subregion, "continent": r.continent,
         "lat": float(r.lat), "lon": float(r.lon), "iso2": r.iso2, "coordSource": r.coordSource}
        for r in regs.itertuples(index=False)
    ]
    ex("""UNWIND $rows AS r MATCH (s:Subregion {name: r.subregion})
          CREATE (p:Region {id: r.id, name: r.name, subregion: r.subregion, continent: r.continent,
                            lat: r.lat, lon: r.lon, iso2: r.iso2, coordSource: r.coordSource,
                            location: point({latitude: r.lat, longitude: r.lon})})-[:IN]->(s)""",
       {"rows": region_rows})

    T_gen = upto if upto is not None else C.TODAY
    gen = genome(d, T_gen)
    recs = d.records if upto is None else d.records[d.records.year <= upto]
    keep_taxa = np.zeros(len(d.taxa), dtype=bool)
    keep_taxa[recs.taxon_idx.to_numpy()] = True
    taxa_rows = []
    common = {} if sealed else gbif.load_names(d)
    for i, t in enumerate(d.taxa.itertuples(index=False)):
        if not keep_taxa[i]:
            continue
        taxa_rows.append({"id": int(t.id), "name": t.name, "group": t.group, "taxaGroup": t.taxaGroup,
                          "kingdom": t.kingdom, "class": getattr(t, "_5"), "order": t.order, "family": t.family,
                          "gbif": t.gbif, "common": common.get(int(t.id)),
                          "genome": [round(float(x), 5) for x in gen[i]]})
    dim = gen.shape[1]
    for chunk in _batches(taxa_rows):
        ex(f"""UNWIND $rows AS t CREATE (:Taxon {{id: t.id, name: t.name, group: t.group, taxaGroup: t.taxaGroup,
              kingdom: t.kingdom, taxClass: t.class, taxOrder: t.order, family: t.family, gbif: t.gbif,
              common: t.common, genome: vector(t.genome, {dim}, FLOAT32)}})""", {"rows": chunk})

    tid = d.taxa.id.astype(int).to_numpy()
    rid = d.regions.id.astype(int).to_numpy()
    rec_rows = [{"t": int(tid[a]), "r": int(rid[b]), "y": int(y), "c": c}
                for a, b, y, c in recs.itertuples(index=False)]
    for chunk in _batches(rec_rows):
        ex("""UNWIND $rows AS e MATCH (t:Taxon {id: e.t}), (r:Region {id: e.r})
              CREATE (t)-[:RECORDED_IN {year: e.y, confidence: e.c}]->(r)""", {"rows": chunk})

    n_routes = 0
    learned = []
    for T in years:
        info = learn_relate.learn(conn, T, verbose=True)
        learned.append(info)
        n_routes += info["routes"]
        until = min(T, C.ROUTES_LEARNED_UNTIL)
        ex("""CREATE (:Capsule {year: $T, role: $role, windowStart: $ws, windowEnd: $we,
                               routesFrom: $rf, routesUntil: $ru, baseRate: $base})""",
           {"T": T, "role": capsule_role(T), "ws": T + 1, "we": T + C.WINDOW,
            "rf": until - C.WINDOW + 1, "ru": until, "base": info["base"]})

    n_seen = 0
    if not sealed:
        seen = gbif.load_presence(d)
        for chunk in _batches(seen):
            ex("""UNWIND $rows AS e MATCH (t:Taxon {id: e.t}), (r:Region {id: e.r})
                  CREATE (t)-[:SEEN_IN {records: e.n, source: 'GBIF'}]->(r)""", {"rows": chunk})
        n_seen = len(seen)
        for chunk in _batches(gbif.checked_taxa(d)):
            ex("UNWIND $ids AS id MATCH (t:Taxon {id: id}) SET t.gbifChecked = true", {"ids": chunk})
        ex("UNWIND $ids AS id MATCH (r:Region {id: id}) SET r.gbifScope = 'country'",
           {"ids": sorted(gbif.region_map(d).values())})
        ev = gbif.evidence_meta()
        if ev:
            ex("""CREATE (:Evidence {source: 'GBIF', kind: 'occurrence records by country', url: $url,
                                     fetchedAt: $fetchedAt, minRecords: $minRecords, citation: $citation})""",
               {k: ev[k] for k in ("url", "fetchedAt", "minRecords", "citation")})

    ex("CREATE FULLTEXT INDEX taxon_name FOR (t:Taxon) ON EACH [t.name, t.common, t.family, t.taxOrder]")
    ex("CREATE FULLTEXT INDEX region_name FOR (r:Region) ON EACH [r.name, r.subregion]")
    ex(f"""CREATE VECTOR INDEX taxon_genome FOR (t:Taxon) ON t.genome
          OPTIONS {{indexConfig: {{`vector.dimensions`: {dim}, `vector.similarity_function`: 'cosine'}}}}""")
    ex("CREATE POINT INDEX region_location FOR (r:Region) ON (r.location)")

    params = {k: getattr(C, k) for k in ("SHRINK", "OLD_WEIGHT", "RECENT_YEARS", "ROUTES_PER_TARGET",
                                          "TIEBREAK", "NATIVE_MIN_REGIONS", "NATIVE_MIN_AGE", "WINDOW")}
    meta = {"source": "FirstRecords v4.0", "doi": C.DOI, "licence": C.LICENCE, "citation": C.CITATION,
            "builtAt": datetime.now(timezone.utc).replace(microsecond=0).isoformat(),
            "sealed": sealed, "recordsUpTo": upto if upto is not None else C.TODAY,
            "params": json.dumps(params, sort_keys=True), "capsules": years}
    ex("""CREATE (:Meta {source: $source, doi: $doi, licence: $licence, citation: $citation, builtAt: $builtAt,
                         sealed: $sealed, recordsUpTo: $recordsUpTo, params: $params, capsules: $capsules})""", meta)
    counts = {
        "regions": len(region_rows), "taxa": len(taxa_rows), "records": len(rec_rows), "routes": n_routes,
        "seenIn": n_seen, "commonNames": sum(1 for t in taxa_rows if t["common"]),
        "learning": learned,
    }
    conn.commit() if not conn.autocommit else None
    conn.close()
    return counts


def compact(scratch: Path, final: Path) -> None:
    """A freshly written bundle keeps its write-ahead space; `relate clone` writes a compact copy
    (76 MB to 6 MB for the full store). Falls back to a plain copy when the CLI is missing."""
    final.parent.mkdir(parents=True, exist_ok=True)
    if final.exists():
        final.unlink()
    cli = shutil.which("relate")
    if cli:
        subprocess.run([cli, "clone", str(scratch), str(final)], check=True,
                       env={**__import__("os").environ, "DO_NOT_TRACK": "1"})
    else:
        print("warning: relate CLI not found, store left uncompacted")
        shutil.copy(scratch, final)
    scratch.unlink()


def build_all(d: Data) -> dict:
    years = capsule_years()
    scratch = C.ROOT / "scratch"
    print("full store")
    report = {"full": write_store(scratch / "stowaway.rl", d, years, upto=None, sealed=False)}
    compact(scratch / "stowaway.rl", C.DATA / "stowaway.rl")
    for T in C.CAPSULES:
        print(f"capsule {T}: routes learned inside the sealed store")
        report[str(T)] = write_store(scratch / f"{T}.rl", d, [T], upto=T, sealed=True)
        compact(scratch / f"{T}.rl", C.DATA / "capsules" / f"{T}.rl")
    for p in sorted(C.DATA.glob("**/*.rl")):
        report.setdefault("sha256", {})[str(p.relative_to(C.ROOT))] = hashlib.sha256(p.read_bytes()).hexdigest()
    return report


def fmt_size(n: int) -> str:
    return f"{n / 1e6:.1f} MB" if n > 1e6 else f"{math.ceil(n / 1e3)} kB"
