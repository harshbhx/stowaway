"""Run every Cypher recipe in agent/PROMPT.md against the sealed 2000 capsule; fail if any errors or returns nothing."""
import re
import sys
from pathlib import Path

import relate

ROOT = Path(__file__).resolve().parents[1]
prompt = (ROOT / "agent" / "PROMPT.md").read_text()
blocks = re.findall(r"```cypher\n(.*?)```", prompt, re.S)
recipes = [b for b in blocks if not b.lstrip().startswith("CREATE")]
conn = relate.connect(str(ROOT / "data" / "capsules" / "2000.rl"), read_only=True)
params = {"place": 80, "taxon": conn.execute("MATCH (t:Taxon {name: 'Aedes albopictus'}) RETURN t.id AS id").fetchone()["id"]}
failed = 0
for i, q in enumerate(recipes, 1):
    try:
        rows = conn.execute(q, {k: v for k, v in params.items() if f"${k}" in q}).fetchall()
        print(f"R{i}: {len(rows)} rows" + ("" if rows else "  <- empty"))
        failed += not rows
    except Exception as e:  # noqa: BLE001
        print(f"R{i}: ERROR {e}")
        failed += 1
leak = conn.execute("MATCH ()-[r:RECORDED_IN]->() WHERE r.year > 2000 RETURN count(r) AS n").fetchone()["n"]
print(f"records after 2000 in the capsule: {leak}")
sys.exit(1 if failed or leak else 0)
