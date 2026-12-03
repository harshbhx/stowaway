"""Exploratory check (defined after the registered test): are stepping-stone places worth watching?

Ranks places with queries/hubs.cypher in a sealed capsule, then asks: did species newly recorded in a top-10
hub in the capsule's last five years reach more new places in the next ten than species newly recorded
elsewhere? Run from the repo root:  python pipeline/scripts/hubs_check.py
"""
import random
import statistics as st

import relate

Q = open("queries/hubs.cypher").read()
FULL = relate.connect("data/stowaway.rl", read_only=True)


def check(year: int) -> None:
    caps = relate.connect(f"data/capsules/{year}.rl", read_only=True)
    hubs = caps.execute(Q, {"asOf": year, "group": None, "limit": 10}).fetchall()
    print(f"\n## As of {year}\n\nTop 10 places: " + ", ".join(f"{h['name']} ({h['moved']})" for h in hubs) + ".\n")
    rows = FULL.execute("""
    MATCH (t:Taxon)-[r:RECORDED_IN]->(p:Region) WHERE r.year >= $from AND r.year <= $to
    WITH t, collect(DISTINCT p.id) AS newIn
    OPTIONAL MATCH (t)-[r2:RECORDED_IN]->(q:Region) WHERE r2.year > $to AND r2.year <= $to + 10
    WITH t, newIn, count(DISTINCT q) AS later
    RETURN any(x IN newIn WHERE x IN $hubs) AS viaHub, size(newIn) AS nNew, later
    """, {"hubs": [h["id"] for h in hubs], "from": year - 4, "to": year}).fetchall()
    a = [r["later"] for r in rows if r["viaHub"] and r["nNew"] == 1]
    b = [r["later"] for r in rows if not r["viaHub"] and r["nNew"] == 1]
    random.seed(20261203)
    boots = sorted(st.mean(random.choices(a, k=len(a))) / st.mean(random.choices(b, k=len(b))) for _ in range(2000))
    print("| Species new in exactly one place, " + f"{year - 4} to {year}" + " | Species | New places reached in the next ten years (mean) |")
    print("| --- | --- | --- |")
    print(f"| in a top-10 place | {len(a)} | {st.mean(a):.3f} |")
    print(f"| elsewhere | {len(b)} | {st.mean(b):.3f} |")
    print(f"\nRatio {st.mean(a) / st.mean(b):.2f} (95% bootstrap interval {boots[50]:.2f} to {boots[1949]:.2f}).")


if __name__ == "__main__":
    print("# Stepping-stone places (exploratory)")
    for y in (1990, 2000):
        check(y)
