"""Grade the forecasts in results/ledger.rl against what really happened (data/stowaway.rl, 2001 to 2010),
next to the graph's own top 10 and the size rule's top 10 for the same places. Writes results/AGENTS.md."""
from collections import defaultdict
from pathlib import Path

import relate

ROOT = Path(__file__).resolve().parents[1]
ledger = ROOT / "results" / "ledger.rl"
if not ledger.exists():
    raise SystemExit("no results/ledger.rl yet: run the agents first (see agent/README.md)")
L = relate.connect(str(ledger), read_only=True)
F = relate.connect(str(ROOT / "data" / "stowaway.rl"), read_only=True)
forecasts = L.execute("MATCH (f:Forecast {asOf: 2000}) RETURN f.agent AS agent, f.place AS place, f.taxon AS taxon").fetchall()
arrived = lambda place, ids: {r["id"] for r in F.execute(
    "MATCH (t:Taxon)-[r:RECORDED_IN]->(:Region {id: $p}) WHERE t.id IN $ids AND r.year > 2000 AND r.year <= 2010 RETURN t.id AS id",
    {"p": place, "ids": list(ids)}).fetchall()}
picks = defaultdict(lambda: defaultdict(list))
for f in forecasts:
    picks[f["agent"]][f["place"]].append(int(f["taxon"]))
wl = (ROOT / "queries" / "watchlist.cypher").read_text()
size = (ROOT / "queries" / "size_rule.cypher").read_text()
places = sorted({f["place"] for f in forecasts})
for p in places:
    picks["route graph"][p] = [r["id"] for r in F.execute(wl, {"place": p, "asOf": 2000, "limit": 40, "group": None, "fine": None}).fetchall() if not r["possiblyNative"]][:10]
    picks["size rule"][p] = [r["id"] for r in F.execute(size, {"place": p, "asOf": 2000, "limit": 10, "group": None, "fine": None}).fetchall()]
lines = ["# Agent forecasts, as of 2000, graded on 2001 to 2010", "", "| Forecaster | Places | Picks | Arrived |", "| --- | --- | --- | --- |"]
for who, by_place in picks.items():
    n = sum(len(v[:10]) for v in by_place.values())
    hit = sum(len(arrived(p, v[:10])) for p, v in by_place.items())
    lines.append(f"| {who} | {len(by_place)} | {n} | {hit} |")
(ROOT / "results" / "AGENTS.md").write_text("\n".join(lines) + "\n")
print("\n".join(lines))
