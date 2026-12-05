"""The narration with the numbers filled in: voice.py, score.py and captions.py all read it here,
so the voice, the sound cues and the captions say the same thing as the pictures (src/research.ts)."""
import json, re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def tokens(r):
    b = {row["asOf"]: row for row in r["backtest"]["rows"]}
    return {
        "records": f"{r['records']:,}", "places": str(r["places"]), "routes": f"{r['routes']:,}",
        "tools": str(r["tools"]), "tests": str(sum(r["tests"].values())), "verify": str(r["verifySeconds"]),
        "cost": str(r["cost"]["usdBillions"]), "ratio2000": f"{round(b[2000]['graph'] / b[2000]['size'], 1):.1f}",
    }


def load():
    cfg = json.loads((ROOT / "src/script.json").read_text())
    r = json.loads((ROOT / "src/research.json").read_text())
    t = tokens(r)
    for sc in cfg["scenes"]:
        sc["vo"] = [re.sub(r"\{(\w+)\}", lambda m: t.get(m.group(1), m.group(0)), x) for x in sc["vo"]]
    return cfg, r
