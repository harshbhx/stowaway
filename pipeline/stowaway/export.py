"""Export data/stowaway.rl for the browser.

Relate's WebAssembly build cannot open a .rl bundle, so the site rebuilds the same
graph in a worker from this export. Everything here is read out of the store with
Cypher, so the browser graph is the store's own content, not a parallel copy.

apps/web/public/graph/
  core.json          places, species, first records, capsules, store fingerprint
  routes-<T>.json    the kept routes for capsule T (loaded when that year is picked)
  genome.json        the 24-number spread profile per species, for "spreads like this"
  map.json           world land outline, pre-projected (equirectangular, 1000 x 500)
  scorecard.json     the back-test results
"""
from __future__ import annotations

import hashlib
import json
import shutil

import relate

from . import config as C
from . import gbif_accepted


def _land_path() -> str:
    gj = json.loads((C.RAW / "ne_110m_land.geojson").read_text(encoding="utf-8"))
    parts = []

    def ring(coords):
        pts = [f"{(lon + 180) / 360 * 1000:.1f} {(90 - lat) / 180 * 500:.1f}" for lon, lat in coords]
        return "M" + "L".join(pts) + "Z"

    for f in gj["features"]:
        g = f["geometry"]
        polys = [g["coordinates"]] if g["type"] == "Polygon" else g["coordinates"]
        for poly in polys:
            parts.append(ring(poly[0]))
    return "".join(parts)


def run() -> None:
    out = C.WEB_PUBLIC
    out.mkdir(parents=True, exist_ok=True)
    store = C.DATA / "stowaway.rl"
    conn = relate.connect(str(store), read_only=True)
    q = lambda s, p=None: conn.execute(s, p or {}).fetchall()

    regions = q("""MATCH (r:Region) RETURN r.id AS id, r.name AS name, r.subregion AS sub, r.continent AS cont,
                   r.lat AS lat, r.lon AS lon, r.iso2 AS iso2 ORDER BY id""")
    taxa = q("""MATCH (t:Taxon) RETURN t.id AS id, t.name AS name, t.group AS g, t.taxaGroup AS tg,
                coalesce(t.common, '') AS common, t.gbif AS gbif, coalesce(t.gbifChecked, false) AS checked ORDER BY id""")
    rix = {r["id"]: i for i, r in enumerate(regions)}
    tix = {t["id"]: i for i, t in enumerate(taxa)}
    recs = q("MATCH (t:Taxon)-[r:RECORDED_IN]->(p:Region) RETURN t.id AS t, p.id AS p, r.year AS y")
    capsules = q("""MATCH (c:Capsule) RETURN c.year AS year, c.role AS role, c.windowStart AS from,
                    c.windowEnd AS to, c.routesFrom AS routesFrom, c.routesUntil AS routesUntil ORDER BY year""")
    meta = q("MATCH (m:Meta) RETURN m.source AS source, m.doi AS doi, m.licence AS licence, "
             "m.citation AS citation, m.builtAt AS builtAt, m.params AS params")[0]
    groups = sorted({t["tg"] for t in taxa})
    core = {
        "v": 2,
        "store": {"file": "data/stowaway.rl", "sha256": hashlib.sha256(store.read_bytes()).hexdigest(),
                  **{k: meta[k] for k in ("source", "doi", "licence", "citation", "builtAt")},
                  "params": json.loads(meta["params"])},
        "capsules": capsules,
        "regions": [[r["id"], r["name"], r["sub"], r["cont"], round(r["lat"], 2), round(r["lon"], 2), r["iso2"]]
                    for r in regions],
        "groups": C.GROUP_ORDER,
        "taxaGroups": groups,
        # [id, name, group index, taxaGroup index, English common name or "", GBIF taxon key or ""]
        "taxa": [[t["id"], t["name"], C.GROUP_ORDER.index(t["g"]), groups.index(t["tg"]), t["common"], t["gbif"] or ""]
                 for t in taxa],
        # [taxon index, region index, year], sorted by taxon so the loader can group them
        "records": sorted([[tix[r["t"]], rix[r["p"]], int(r["y"])] for r in recs]),
    }
    (out / "core.json").write_text(json.dumps(core, separators=(",", ":"), ensure_ascii=False), encoding="utf-8")

    for c in capsules:
        T = c["year"]
        rows = q("""MATCH (a:Region)-[rt:ROUTE {asOf: $T}]->(b:Region)
                    RETURN a.id AS a, b.id AS b, rt.group AS g, rt.q AS q, rt.moved AS m, rt.eligible AS e""",
                 {"T": T})
        routes = [[rix[r["a"]], rix[r["b"]], C.GROUP_ORDER.index(r["g"]), r["q"], int(r["m"]), int(r["e"])]
                  for r in rows]
        (out / f"routes-{T}.json").write_text(json.dumps({"asOf": T, "routes": routes}, separators=(",", ":")), encoding="utf-8")

    gen = q("""MATCH (t:Taxon)-[:RECORDED_IN]->(p) WITH t, count(p) AS n WHERE n >= 2
               RETURN t.id AS id, t.genome AS g""")
    genome = {"dim": 24, "rows": [[tix[r["id"]], [round(float(x), 3) for x in (r["g"].values if hasattr(r["g"], "values") else r["g"])]]
                                  for r in gen]}
    (out / "genome.json").write_text(json.dumps(genome, separators=(",", ":")), encoding="utf-8")
    # GBIF evidence for Today's lists, loaded by the browser only when Today is opened
    seen = q("MATCH (t:Taxon)-[s:SEEN_IN]->(r:Region) RETURN t.id AS t, r.id AS r, s.records AS n")
    ev = q("MATCH (e:Evidence) RETURN e.source AS source, e.kind AS kind, e.url AS url, e.fetchedAt AS fetchedAt, "
           "e.minRecords AS minRecords, e.citation AS citation")
    scoped = {r["id"] for r in q("MATCH (r:Region) WHERE r.gbifScope IS NOT NULL RETURN r.id AS id")}
    # correction layer: pairs the store's synonym GBIF keys missed (results/gbif-accepted.json); the store itself is unchanged
    # kept apart from "rows" (which is the store's SEEN_IN, checked against the parity fixtures); read by lists.ts and the flat tables
    have = {(s["t"], s["r"]) for s in seen}
    corrected = sorted([tix[t], rix[r], n] for t, r, n in gbif_accepted.pairs() if (t, r) not in have)
    (out / "seen.json").write_text(json.dumps({
        "evidence": ev[0] if ev else None,
        "rows": sorted([tix[s["t"]], rix[s["r"]], int(s["n"])] for s in seen),
        "corrected": corrected,
        "checked": [tix[t["id"]] for t in taxa if t["checked"]],
        "scoped": sorted(rix[i] for i in scoped),
    }, separators=(",", ":")), encoding="utf-8")
    counts = {r["id"]: r["n"] for r in q("MATCH (p:Region)<-[r:RECORDED_IN]-() RETURN p.id AS id, count(r) AS n")}
    places = [{"id": r["id"], "name": r["name"], "subregion": r["sub"], "continent": r["cont"], "lat": round(r["lat"], 2),
               "lon": round(r["lon"], 2), "iso2": r["iso2"], "records": counts.get(r["id"], 0),
               "gbif": r["id"] in scoped} for r in regions]
    (out / "places.json").write_text(json.dumps(sorted(places, key=lambda p: p["name"]), separators=(",", ":"), ensure_ascii=False), encoding="utf-8")
    (out / "map.json").write_text(json.dumps({"viewBox": "0 0 1000 500", "land": _land_path()}), encoding="utf-8")
    shutil.copy(C.RESULTS / "scorecard.json", out / "scorecard.json")
    if (C.RESULTS / "robustness.json").exists():
        rb = json.loads((C.RESULTS / "robustness.json").read_text(encoding="utf-8"))
        for y in rb["uncertainty"].values():
            y.pop("perPlace", None)
        (out / "robustness.json").write_text(json.dumps(rb, separators=(",", ":")), encoding="utf-8")
    fc = C.RESULTS / "forecasts-2023.json"
    if fc.exists():
        doc = json.loads(fc.read_text(encoding="utf-8"))
        (out / "forecast.json").write_text(json.dumps({
            "sha256": hashlib.sha256(fc.read_bytes()).hexdigest(), "sealedOn": doc["sealedOn"], "window": doc["window"],
            "lists": len(doc["lists"]), "picks": sum(len(l["picks"]) for l in doc["lists"]),
            "places": len({l["place"] for l in doc["lists"]}), "store": doc["store"]["sha256"],
        }, indent=1), encoding="utf-8")
    manifest = {"sha256": core["store"]["sha256"], "builtAt": core["store"]["builtAt"],
                "capsules": [c["year"] for c in capsules],
                "counts": {"places": len(regions), "species": len(taxa), "records": len(recs)}}
    (out / "manifest.json").write_text(json.dumps(manifest, indent=1), encoding="utf-8")
    conn.close()
    sizes = {p.name: p.stat().st_size for p in sorted(out.iterdir())}
    print("exported:", {k: f"{v / 1e6:.2f} MB" for k, v in sizes.items()},
          f"| {len(regions)} places, {len(taxa)} species, {len(recs)} records")
